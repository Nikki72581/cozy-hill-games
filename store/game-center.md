# Setting up Game Center in App Store Connect

The lists are in [game-center.json](../game-center.json), and the pictures in [game-center/](game-center). An ID can't be changed once it's live, so check the lists before the first release.

## 1. Get a key (once)
1. In App Store Connect, open **Users and Access**, then **Integrations**, then **App Store Connect API**.
2. Under **Team Keys**, make a key with the **App Manager** role. The first time, Apple may ask you to request access.
3. Download it. Apple only lets you do that once. Leave it in Downloads, never in this folder, and never paste it into a chat.
4. Note the **Key ID** beside it and the **Issuer ID** above the list.

## 2. Create the leaderboards and achievements
In Terminal on your Mac, with your own two IDs filled in:

```
cd ~/cozy-hill-games
export ASC_KEY_ID=your-key-id
export ASC_ISSUER_ID=your-issuer-id
export ASC_KEY_FILE=~/Downloads/AuthKey_$ASC_KEY_ID.p8
node scripts/game-center-setup.mjs
```

That only shows what it would do. To create everything:

```
node scripts/game-center-setup.mjs --create
```

It leaves alone what's already there. If it stops, run it again and it carries on.

## 3. With the 1.3 release
On the 1.3 version's page in App Store Connect, turn on **Game Center**, and add the four leaderboards and 22 achievements. They're reviewed with the app.

The daily leaderboards start at a midnight UTC soon after they're created.
