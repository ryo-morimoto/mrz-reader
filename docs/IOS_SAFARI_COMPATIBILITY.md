# iOS Safari互換性ドキュメント

このドキュメントでは、MRZリーダーアプリケーションにおけるiOS Safari対応の詳細を説明します。

## 実装済みの対応

### 1. Video要素の必須属性

iOS SafariでgetUserMedia()を使用する際、video要素には以下の属性が必須です：

```jsx
<video
  autoPlay
  playsInline
  muted
/>
```

**実装箇所**: `app/mrz/CameraPage.tsx:333-335`

- `autoPlay`: ストリームが設定されたら自動的に再生を開始
- `playsInline`: フルスクリーンではなくインライン再生（iOS必須）
- `muted`: 音声なしで自動再生を許可（iOS必須）

### 2. 明示的な属性設定

ReactのJSX属性に加えて、プログラム的に属性を設定することでiOS Safariでの互換性を向上：

```typescript
video.setAttribute("autoplay", "");
video.setAttribute("muted", "");
video.setAttribute("playsinline", "");
```

**実装箇所**: `app/mrz/CameraPage.tsx:189-191`

### 3. エラーハンドリングの強化

iOS Safari特有のエラーを適切にハンドリング：

**実装箇所**: `app/mrz/hooks/useCamera.ts:68-92`

| エラー名 | 原因 | ユーザー向けメッセージ |
|---------|------|---------------------|
| `NotAllowedError` | カメラアクセス拒否 | カメラへのアクセスが許可されませんでした |
| `NotFoundError` | カメラデバイスなし | カメラデバイスが見つかりませんでした |
| `NotReadableError` | カメラが使用中 | カメラが他のアプリケーションで使用中です |
| `OverconstrainedError` | 解像度非サポート | 要求された解像度がサポートされていません |
| `SecurityError` | セキュリティ制約 | HTTPSで接続しているか確認してください |
| `AbortError` | 起動中断 | カメラの起動が中断されました |

### 4. MediaStreamTrackイベント監視

iOS Safariでは、MediaStreamTrackが予期せず終了する問題があります。これを検出するため、イベントリスナーを設定：

**実装箇所**: `app/mrz/CameraPage.tsx:194-205`

```typescript
stream.getTracks().forEach((track) => {
  track.addEventListener("ended", () => {
    console.warn("MediaStreamTrack ended unexpectedly");
    setPreviewError("カメラ映像が予期せず停止しました");
  });

  track.addEventListener("mute", () => {
    console.warn("MediaStreamTrack muted");
  });
});
```

### 5. 確実なストリーム停止

iOS Safariでストリームを適切にクリーンアップするため、明示的にトラックを停止：

**実装箇所**: `app/mrz/CameraPage.tsx:208-220`

```typescript
const stream = video.srcObject as MediaStream;
stream.getTracks().forEach((track) => {
  track.stop();
});
video.srcObject = null;
video.load();
```

### 6. iOS Safari検出

ユーザーエージェントベースのiOS Safari検出：

**実装箇所**: `app/mrz/CameraPage.tsx:151-161`

```typescript
function isIOSSafari(): boolean {
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isWebKit = /WebKit/.test(ua);
  const isChrome = /CriOS/.test(ua);
  const isFirefox = /FxiOS/.test(ua);
  return isIOS && isWebKit && !isChrome && !isFirefox;
}
```

### 7. iOS固有のUI通知

iOS/iPadOSユーザーに対して、HTTPS要件を表示：

**実装箇所**: `app/mrz/CameraPage.tsx:415-419`

## 既知の制約事項

### 1. HTTPS必須

iOS SafariではHTTP接続でgetUserMedia()を使用できません。必ずHTTPSでアクセスする必要があります。

**対応**: `app/mrz/hooks/useCamera.ts:45-51`でSecureContext確認を実装

### 2. 複数のgetUserMedia()呼び出し

同じメディアタイプで複数回getUserMedia()を呼び出すと、以前のトラックがミュートされる問題があります。

**対応**: アプリケーションでは単一のカメラストリームのみを使用する設計

### 3. パフォーマンス

iOS SafariではgetUserMedia()の初期化が他のブラウザより遅い傾向があります。

**対応**: ローディング状態とプログレス表示を実装済み

### 4. バックグラウンド復帰時の問題

iOS 14+では、アプリがバックグラウンドから復帰した際にMediaStreamTrackが停止する場合があります。

**対応**: `ended`イベントリスナーでユーザーに通知

## テスト推奨事項

iOS Safariでの動作確認時は、以下をテストしてください：

1. **初回アクセス**: カメラ許可プロンプトの表示と承認
2. **HTTP/HTTPS**: HTTPアクセス時のエラーメッセージ
3. **カメラなしデバイス**: 適切なエラーハンドリング
4. **バックグラウンド復帰**: スリープ後のストリーム状態
5. **他アプリとの競合**: 別アプリでカメラ使用中の動作
6. **画面回転**: 縦横回転時のビデオ表示

## 参考リソース

- [WebKit Blog: New &lt;video&gt; Policies for iOS](https://webkit.org/blog/6784/new-video-policies-for-ios/)
- [Guide to WebRTC with Safari in the Wild](https://webrtchacks.com/guide-to-safari-webrtc/)
- [Autoplay restrictions and WebRTC](https://webrtchacks.com/autoplay-restrictions-and-webrtc/)
- [WebKit Bug 179363](https://bugs.webkit.org/show_bug.cgi?id=179363)

## 更新履歴

- 2025-10-29: 初版作成（iOS Safari対応強化）
