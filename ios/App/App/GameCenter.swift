import Capacitor
import GameKit
import WebKit

// Game Center for app/gamecenter.js. That file works out the scores and
// achievements; this one passes them to Apple.
//
// Nothing here runs until the page calls connect(), because on newer versions of
// iOS turning Game Center on can bring up Apple's own sign-in, full screen.

/// The app's page, with our own plugin added to the ones from npm.
class CozyViewController: CAPBridgeViewController {
    /// Tells every page the kind of device and the real version of iOS, for problem reports
    /// (app/problems.js). Since iOS 26, a page that asks the browser gets an old version.
    /// "launch" is random and new each time the app starts. It only tells "the page was
    /// shut down" from "the app was closed", and never leaves the device.
    override func webView(with frame: CGRect, configuration: WKWebViewConfiguration) -> WKWebView {
        let version = ProcessInfo.processInfo.operatingSystemVersion
        let type = ProcessInfo.processInfo.isiOSAppOnMac ? "Mac" : UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone"
        let source = "window.COZY_DEVICE = { type: '\(type)', os: '\(version.majorVersion).\(version.minorVersion)', launch: '\(UUID().uuidString)' };"
        configuration.userContentController.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        return super.webView(with: frame, configuration: configuration)
    }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GameCenterPlugin())
    }
}

@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "connect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "report", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise)
    ]

    // What Apple already has for this player, so nothing is sent twice.
    // The player's ID is only compared, in memory. It's never saved, shown or sent.
    private var player = ""
    private var earned: [String: Double] = [:]
    private var scores: [String: Int] = [:]
    private var loaded = false
    // The first report is for progress made earlier. It's sent without banners.
    private var caughtUp = false
    private var sending: Task<Void, Never>?

    /// Signs in. Answers at once with where things stand; "change" says how it turned out.
    @objc func connect(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if !GKLocalPlayer.local.isAuthenticated {
                GKLocalPlayer.local.authenticateHandler = { [weak self] signIn, error in
                    guard let self = self else { return }
                    if let signIn = signIn {
                        self.bridge?.viewController?.present(signIn, animated: true)
                        return
                    }
                    let code = (error as? GKError)?.code
                    self.notifyListeners("change", data: [
                        "signedIn": GKLocalPlayer.local.isAuthenticated,
                        "declined": code == .cancelled || code == .userDenied || code == .notAuthenticated
                    ])
                }
            }
            call.resolve(["signedIn": GKLocalPlayer.local.isAuthenticated])
        }
    }

    /// { achievements: [{ id, percent }], scores: [{ id, score, day }], banner }
    @objc func report(_ call: CAPPluginCall) {
        let achievements = (call.getArray("achievements") ?? []).compactMap { $0 as? JSObject }
            .compactMap { item -> (String, Double)? in
                guard let id = item["id"] as? String, let percent = (item["percent"] as? NSNumber)?.doubleValue else { return nil }
                return (id, percent)
            }
        let best = (call.getArray("scores") ?? []).compactMap { $0 as? JSObject }
            .compactMap { item -> (String, Int, String)? in
                guard let id = item["id"] as? String, let score = (item["score"] as? NSNumber)?.intValue else { return nil }
                return (id, score, item["day"] as? String ?? "")
            }
        let banner = call.getBool("banner") ?? false
        // One at a time, in order
        DispatchQueue.main.async {
            let before = self.sending
            self.sending = Task { @MainActor in
                await before?.value
                await self.send(achievements, best, banner)
                call.resolve(["signedIn": GKLocalPlayer.local.isAuthenticated])
            }
        }
    }

    // Anything that fails, with no connection say, is tried again the next time the app opens.
    @MainActor
    private func send(_ achievements: [(String, Double)], _ best: [(String, Int, String)], _ banner: Bool) async {
        let me = GKLocalPlayer.local
        guard me.isAuthenticated else { return }
        if player != me.gamePlayerID {
            player = me.gamePlayerID
            earned = [:]
            scores = [:]
            loaded = false
            caughtUp = false
        }
        do {
            if !loaded {
                for a in try await GKAchievement.loadAchievements() { earned[a.identifier] = a.percentComplete }
                loaded = true
            }
            let new = achievements.filter { $0.1 > earned[$0.0] ?? 0 }
            if !new.isEmpty {
                try await GKAchievement.report(new.map { id, percent in
                    let a = GKAchievement(identifier: id)
                    a.percentComplete = percent
                    a.showsCompletionBanner = banner && caughtUp
                    return a
                })
                for (id, percent) in new { earned[id] = percent }
            }
            caughtUp = true
        } catch {
            CAPLog.print("Game Center achievements:", error.localizedDescription)
        }
        for (id, score, day) in best where scores[id + day] != score {
            do {
                try await GKLeaderboard.submitScore(score, context: 0, player: me, leaderboardIDs: [id])
                scores[id + day] = score
            } catch {
                CAPLog.print("Game Center score:", error.localizedDescription)
            }
        }
    }

    /// Opens Apple's achievements, or its leaderboards, over the app. Not its dashboard: before
    /// the game's first release with Game Center, that can look empty even when the lists aren't.
    @objc func show(_ call: CAPPluginCall) {
        let state: GKGameCenterViewControllerState = call.getString("list") == "leaderboards" ? .leaderboards : .achievements
        DispatchQueue.main.async {
            guard GKLocalPlayer.local.isAuthenticated else {
                call.resolve(["signedIn": false])
                return
            }
            GKAccessPoint.shared.parentWindow = self.bridge?.viewController?.view.window
            GKAccessPoint.shared.trigger(state: state) {}
            call.resolve(["signedIn": true])
        }
    }
}
