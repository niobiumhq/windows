# Installing on Windows

Niobium runs on Windows 11, and on Windows 10 with the free WebView2 part from Microsoft, which the installer adds when it is missing. It installs for your account only and doesn't need administrator rights.

## “Windows protected your PC”

You will probably see this blue window when you open the installer. Windows shows it for programs that don't have a paid signature. This is a free project, so it has none.

To continue, choose **More info**, then **Run anyway**.

If you want to be sure that your file is the real one:

1. Download it only from [this project's releases](https://github.com/natekk8/context/releases).
2. Open PowerShell in your downloads folder and run `Get-FileHash .\Niobium-Context-0.1.0-setup.exe`.
3. Compare the result with `SHA256SUMS.txt` on the release page. Both must be the same.

You can also [build it yourself](../CONTRIBUTING.md) from the source code.

## Removing it

Open Windows Settings, Apps, Installed apps, and uninstall Niobium. Your projects stay as they are, including their `niobium` folders and the instructions for agents.

To remove those too, do it before you uninstall: open a project and go to Settings, This project. **Remove** takes away the instructions. **Delete…** also deletes the notes. Neither touches your code.
