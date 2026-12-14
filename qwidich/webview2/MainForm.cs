using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;

namespace Qwidich.WebView2;

internal sealed class MainForm : Form
{
    private readonly WebView2 _webView = new();

    public MainForm()
    {
        Text = "Qwidich";
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1440, 900);
        MinimumSize = new Size(960, 640);
        BackColor = Color.FromArgb(11, 16, 48);
        AutoScaleMode = AutoScaleMode.Dpi;
        _webView.Dock = DockStyle.Fill;
        Controls.Add(_webView);
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        var pagePath = Path.Combine(AppContext.BaseDirectory, "dist", "index.html");
        if (!File.Exists(pagePath))
        {
            MessageBox.Show(this,
                "קובצי המשחק לא נמצאו. יש לחלץ את כל תוכן קובץ ה-ZIP לתיקייה אחת ולהפעיל משם את Qwidich.exe.",
                "Qwidich", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
            return;
        }

        try
        {
            await _webView.EnsureCoreWebView2Async();
            _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            _webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _webView.CoreWebView2.Navigate(new Uri(pagePath).AbsoluteUri);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            var answer = MessageBox.Show(this,
                "Microsoft Edge WebView2 Runtime אינו מותקן במחשב. אפשר להתקין אותו בחינם מאתר Microsoft ואז להפעיל את המשחק מחדש. לפתוח את דף ההתקנה?",
                "נדרש WebView2 Runtime", MessageBoxButtons.YesNo, MessageBoxIcon.Information);
            if (answer == DialogResult.Yes)
                Process.Start(new ProcessStartInfo("https://developer.microsoft.com/microsoft-edge/webview2/") { UseShellExecute = true });
            Close();
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, "לא ניתן להפעיל את חלון המשחק.\n" + ex.Message,
                "שגיאה בהפעלת Qwidich", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }
}
