# Installing on Windows

Niobium runs on Windows 11, and on Windows 10 with the free WebView2 part from Microsoft, which the installer adds when it is missing. It installs for your account only and doesn't need administrator rights.

## “Windows protected your PC”

You will probably see this blue window when you open the installer. Windows shows it for programs that don't have a code-signing certificate yet. This is a free, open-source preview, so it has none yet.

To continue, choose **More info**, then **Run anyway**.

If you want to be sure that your file is the real one:

1. Download it only from [this project's releases](https://github.com/niobiumhq/windows/releases).
2. Open PowerShell in your downloads folder and run:
   ```powershell
   Get-FileHash .\Niobium_0.1.0_x64-setup.exe -Algorithm SHA256
   ```
3. Compare the result with `SHA256SUMS.txt` on the release page. Both must match.
4. For releases built by GitHub Actions (starting after `v0.1.0`), you can also verify that the installer was built directly from this public repository with:
   ```powershell
   gh attestation verify .\Niobium_0.1.0_x64-setup.exe --repo niobiumhq/windows
   ```

You can also [build it yourself](../README.md#build-from-source) from the source code.

## Removing it

Open Windows Settings, Apps, Installed apps, and uninstall Niobium. Your projects stay as they are, including their `niobium` folders and the instructions for agents.

To remove those too, do it before you uninstall: open a project and go to Settings, This project. **Remove** takes away the instructions. **Delete…** also deletes the notes. Neither touches your code.
