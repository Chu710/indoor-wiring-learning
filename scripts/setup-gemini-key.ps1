Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$form = New-Object System.Windows.Forms.Form
$form.Text = '設定 Gemini API 金鑰'
$form.StartPosition = 'CenterScreen'
$form.Size = New-Object System.Drawing.Size(520, 240)
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.TopMost = $true

$instruction = New-Object System.Windows.Forms.Label
$instruction.Text = '從 Google AI Studio 複製金鑰，貼在下方，再按「儲存」。'
$instruction.Location = New-Object System.Drawing.Point(20, 20)
$instruction.Size = New-Object System.Drawing.Size(470, 28)
$form.Controls.Add($instruction)

$keyBox = New-Object System.Windows.Forms.TextBox
$keyBox.Location = New-Object System.Drawing.Point(20, 55)
$keyBox.Size = New-Object System.Drawing.Size(470, 28)
$keyBox.UseSystemPasswordChar = $true
$form.Controls.Add($keyBox)

$note = New-Object System.Windows.Forms.Label
$note.Text = '金鑰只會儲存在這台 Windows 電腦的使用者環境變數，不會寫進 GitHub。'
$note.Location = New-Object System.Drawing.Point(20, 95)
$note.Size = New-Object System.Drawing.Size(470, 44)
$form.Controls.Add($note)

$save = New-Object System.Windows.Forms.Button
$save.Text = '儲存'
$save.Location = New-Object System.Drawing.Point(305, 150)
$save.Size = New-Object System.Drawing.Size(85, 30)
$form.Controls.Add($save)

$cancel = New-Object System.Windows.Forms.Button
$cancel.Text = '取消'
$cancel.Location = New-Object System.Drawing.Point(405, 150)
$cancel.Size = New-Object System.Drawing.Size(85, 30)
$cancel.Add_Click({ $form.Close() })
$form.Controls.Add($cancel)

$save.Add_Click({
    $key = $keyBox.Text.Trim()
    if ($key.Length -lt 20) {
        [System.Windows.Forms.MessageBox]::Show('請貼上完整的 Gemini API 金鑰。', '金鑰未完成', 'OK', 'Warning') | Out-Null
        return
    }
    try {
        [Environment]::SetEnvironmentVariable('GEMINI_API_KEY', $key, 'User')
        $keyBox.Clear()
        $key = $null
        [System.Windows.Forms.MessageBox]::Show('設定完成。請重新開啟網站啟動視窗，讓新的金鑰生效。', '已儲存', 'OK', 'Information') | Out-Null
        $form.Close()
    } catch {
        [System.Windows.Forms.MessageBox]::Show('儲存失敗。請確認目前的 Windows 帳號可修改使用者環境變數。', '設定失敗', 'OK', 'Error') | Out-Null
    }
})

$form.AcceptButton = $save
$form.CancelButton = $cancel
[void]$form.ShowDialog()
