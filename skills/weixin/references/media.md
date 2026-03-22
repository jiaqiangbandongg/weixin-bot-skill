# Media Operations Reference

## Uploading Files

```bash
weixin upload <path> --to <userId>
```

Uploads a local file to the WeChat CDN with AES-128-ECB encryption.

### Parameters
- `<path>` — Local file path
- `--to <userId>` — Target user ID (required by CDN API)

### Output
```json
{
  "ok": true,
  "filekey": "abc123hex",
  "fileSize": 102400,
  "fileSizeCiphertext": 102416,
  "downloadParam": "encrypted_query_string"
}
```

## Downloading Files

```bash
weixin download <url> [--out <dir>]
```

Downloads a remote media URL to a local file.

### Parameters
- `<url>` — Remote URL to download
- `--out <dir>` — Output directory (default: `/tmp/weixin-bot/downloads`)

### Output
```json
{"ok": true, "path": "/tmp/weixin-bot/downloads/file.jpg"}
```

## Media in Messages

When receiving messages via `weixin messages --watch`, media files are automatically:
1. Downloaded from the WeChat CDN
2. Decrypted (AES-128-ECB)
3. Saved to a local temp directory
4. Referenced in the message JSON as `mediaPath`

You typically don't need to use `download` manually — media arrives with the message.

## Supported Media Types

| Type | Upload Media Code | Typical Extensions |
|------|------------------|--------------------|
| Image | 1 | jpg, png, gif, webp |
| Video | 2 | mp4, mov, avi |
| File | 3 | pdf, doc, zip, etc. |
| Voice | 4 | mp3, wav, amr, silk |

## CDN Encryption

All media on the WeChat CDN is encrypted with AES-128-ECB:
- A random 128-bit key is generated per upload
- The file is padded (PKCS7) and encrypted before upload
- The key is stored alongside the message metadata
- Download requires the encrypted query parameter from the upload response
