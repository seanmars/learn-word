// 管理頁面. 頁面由 Worker 直接回傳, 不使用 static assets:
// 帶有 static assets 的 Worker 拿不到 ctx.access.
export const PAGE_HTML = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>learn-word: Space 管理</title>
<style>
  body { max-width: 44rem; margin: 2rem auto; padding: 0 1rem; font: 16px/1.5 system-ui, sans-serif; color: #1f2933; }
  h1 { font-size: 1.5rem; }
  form { display: flex; gap: .5rem; }
  input { flex: 1; min-width: 0; padding: .5rem .75rem; border: 1px solid #cbd2d9; border-radius: 6px; font: inherit; }
  button { padding: .4rem .9rem; border: 1px solid #cbd2d9; border-radius: 6px; background: #fff; font: inherit; cursor: pointer; }
  button:hover { background: #f1f3f5; }
  button.primary { border-color: #1f3d36; background: #1f3d36; color: #fff; }
  ul { padding: 0; list-style: none; border: 1px solid #cbd2d9; border-radius: 10px; }
  li { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; padding: .75rem 1rem; }
  li + li { border-top: 1px solid #cbd2d9; }
  li div { flex: 1; min-width: 0; }
  small, .mute { color: #616e7c; }
  #error { color: #b42318; }
  #issued { margin: 1rem 0; padding: 1rem; border: 1px solid #cbd2d9; border-radius: 10px; }
  code { display: block; margin: .5rem 0; padding: .4rem .6rem; border-radius: 6px; background: #f1f3f5; word-break: break-all; }
  [hidden] { display: none; }
</style>
</head>
<body>
<h1>Space 管理</h1>

<form id="create">
  <input id="name" maxlength="50" placeholder="新的 space 名稱" aria-label="新的 space 名稱" required>
  <button class="primary">建立</button>
</form>

<p id="error" role="alert" hidden></p>

<div id="issued" role="status" hidden>
  <strong id="issued-name"></strong> 的 key. 這個 key 只顯示這一次, 請立刻複製.
  <code id="issued-key"></code>
  <button id="copy" type="button">複製</button>
  <button id="close" type="button">關閉</button>
</div>

<p id="empty" class="mute" hidden>還沒有 space. 先建立一個.</p>
<ul id="spaces" hidden></ul>

<script>
const $ = (id) => document.getElementById(id)
const formatTime = (iso) => new Date(iso).toLocaleString('zh-TW')

const showError = (message) => {
  $('error').textContent = message
  $('error').hidden = !message
}

// 呼叫管理 API. 失敗時顯示錯誤並回傳 undefined.
const callApi = async (path, method = 'GET', body) => {
  showError('')
  try {
    const response = await fetch('/api/spaces' + path, { method, body: body && JSON.stringify(body) })
    const result = await response.json()
    if (response.ok) return result
    showError(result.error || 'HTTP ' + response.status)
  } catch {
    // Access 的登入過期時, API 會被導向登入頁面, fetch 無法讀取.
    showError('無法呼叫管理 API. 請重新整理頁面, 再登入一次.')
  }
}

const showKey = ({ space, key }) => {
  $('issued-name').textContent = space.name
  $('issued-key').textContent = key
  $('copy').textContent = '複製'
  $('issued').hidden = false
}

const addButton = (item, label, confirmText, action) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = label
  button.onclick = async () => {
    if (!confirm(confirmText)) return
    const result = await action()
    if (!result) return
    if (result.key) showKey(result)
    await loadSpaces()
  }
  item.append(button)
}

const loadSpaces = async () => {
  const result = await callApi('')
  if (!result) return
  $('empty').hidden = result.spaces.length > 0
  $('spaces').hidden = result.spaces.length === 0
  $('spaces').replaceChildren(...result.spaces.map((space) => {
    const item = document.createElement('li')
    const info = document.createElement('div')
    const name = document.createElement('strong')
    const detail = document.createElement('small')
    // 使用 textContent, 不使用 innerHTML: space 的名稱是使用者輸入的文字.
    name.textContent = space.name
    detail.textContent = 'Key 更新: ' + formatTime(space.keyRotatedAt) + ' · 單字更新: ' +
      (space.updatedAt ? formatTime(space.updatedAt) : '尚未同步')
    info.append(name, document.createElement('br'), detail)
    item.append(info)
    addButton(item, '輪替 key', '輪替 "' + space.name + '" 的 key? 舊的 key 會立刻失效.',
      () => callApi('/' + space.id + '/rotate-key', 'POST'))
    addButton(item, '刪除', '刪除 "' + space.name + '"? 這個 space 的單字也會刪除, 而且不能復原.',
      () => callApi('/' + space.id, 'DELETE'))
    return item
  }))
}

$('create').onsubmit = async (event) => {
  event.preventDefault()
  const result = await callApi('', 'POST', { name: $('name').value })
  if (!result) return
  $('name').value = ''
  showKey(result)
  await loadSpaces()
}
$('copy').onclick = async () => {
  await navigator.clipboard.writeText($('issued-key').textContent)
  $('copy').textContent = '已複製'
}
$('close').onclick = () => { $('issued').hidden = true }

loadSpaces()
</script>
</body>
</html>
`
