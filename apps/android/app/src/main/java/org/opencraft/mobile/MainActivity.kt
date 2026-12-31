package org.opencraft.mobile

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.net.http.SslError
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    companion object {
        private const val PREFS = "opencraft-mobile"
        private const val SERVER_KEY = "server_url"
        private const val DEMO_SERVER = "https://opencraft.chenithaheremail.workers.dev"
    }

    private lateinit var root: LinearLayout
    private lateinit var webView: WebView
    private lateinit var contentFrame: FrameLayout
    private lateinit var offlinePanel: LinearLayout
    private lateinit var offlineMessage: TextView
    private var currentServer: String = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        currentServer = getSharedPreferences(PREFS, MODE_PRIVATE).getString(SERVER_KEY, "") ?: ""
        buildInterface()
        if (currentServer.isBlank()) {
            showServerDialog(DEMO_SERVER)
        } else {
            connect(currentServer, save = false)
        }
    }

    @Suppress("SetJavaScriptEnabled")
    private fun buildInterface() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.rgb(244, 244, 242))
        }

        val toolbar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), dp(8), dp(12), dp(8))
            setBackgroundColor(Color.WHITE)
        }
        val title = TextView(this).apply {
            text = "OpenCraft"
            textSize = 18f
            setTextColor(Color.rgb(38, 37, 42))
            typeface = android.graphics.Typeface.DEFAULT_BOLD
        }
        toolbar.addView(title, LinearLayout.LayoutParams(0, dp(44), 1f))
        val changeServer = Button(this).apply {
            text = "Server"
            isAllCaps = false
            setOnClickListener { showServerDialog(currentServer) }
        }
        toolbar.addView(changeServer, LinearLayout.LayoutParams(dp(92), dp(40)))

        contentFrame = FrameLayout(this)
        webView = WebView(this)
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            loadsImagesAutomatically = true
            mediaPlaybackRequiresUserGesture = false
            userAgentString = userAgentString + " OpenCraftAndroid/0.1.0"
        }
        android.webkit.CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                super.onPageStarted(view, url, favicon)
                offlinePanel.visibility = View.GONE
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                offlinePanel.visibility = View.GONE
                webView.visibility = View.VISIBLE
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    showOffline(error?.description?.toString() ?: "The server could not be reached.")
                }
            }

            override fun onReceivedSslError(view: WebView?, handler: SslErrorHandler?, error: SslError?) {
                handler?.cancel()
                showOffline("The server's secure connection could not be verified. Check the server URL and certificate.")
            }
        }
        contentFrame.addView(
            webView,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        )
        offlinePanel = buildOfflinePanel()
        contentFrame.addView(
            offlinePanel,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        )
        offlinePanel.visibility = View.GONE

        root.addView(toolbar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(58)))
        root.addView(contentFrame, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
    }

    private fun buildOfflinePanel(): LinearLayout {
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(28), dp(24), dp(28), dp(24))
            setBackgroundColor(Color.rgb(244, 244, 242))
        }
        val heading = TextView(this).apply {
            text = "Can't reach this OpenCraft server"
            textSize = 20f
            setTextColor(Color.rgb(38, 37, 42))
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
        }
        offlineMessage = TextView(this).apply {
            text = "Check your connection and retry. Your account and data remain on your configured server."
            textSize = 13f
            setTextColor(Color.rgb(99, 97, 104))
            gravity = Gravity.CENTER
            setPadding(0, dp(12), 0, dp(20))
        }
        val retry = Button(this).apply {
            text = "Retry connection"
            isAllCaps = false
            setOnClickListener { if (currentServer.isNotBlank()) connect(currentServer, save = false) }
        }
        val change = Button(this).apply {
            text = "Change server"
            isAllCaps = false
            setOnClickListener { showServerDialog(currentServer) }
        }
        panel.addView(heading, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        panel.addView(offlineMessage, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        panel.addView(retry)
        panel.addView(change)
        return panel
    }

    private fun showServerDialog(existing: String) {
        val field = EditText(this).apply {
            hint = "https://your-opencraft.example.com"
            setSingleLine(true)
            textSize = 15f
            setText(if (existing.isNotBlank()) existing else DEMO_SERVER)
            setSelection(text.length)
            setPadding(dp(12), dp(10), dp(12), dp(10))
        }
        val dialog = AlertDialog.Builder(this)
            .setTitle("Choose your OpenCraft server")
            .setMessage("Use the URL from your self-hosted setup. Sign-in will be handled by that server.")
            .setView(field)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Connect", null)
            .create()
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val result = normalizeServer(field.text.toString())
                if (result == null) {
                    field.error = "Enter a valid HTTPS server URL."
                } else {
                    dialog.dismiss()
                    connect(result, save = true)
                }
            }
        }
        dialog.show()
    }

    private fun normalizeServer(raw: String): String? {
        return try {
            val candidate = raw.trim().trimEnd('/')
            val uri = Uri.parse(candidate)
            val host = uri.host ?: return null
            if (uri.scheme != "https" || uri.userInfo != null) return null
            if (uri.query != null || uri.fragment != null) return null
            host.takeIf { it.isNotBlank() }?.let { candidate }
        } catch (_: Exception) {
            null
        }
    }

    private fun connect(server: String, save: Boolean) {
        val normalized = normalizeServer(server)
        if (normalized == null) {
            showServerDialog("")
            return
        }
        currentServer = normalized
        if (save) {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(SERVER_KEY, normalized).apply()
        }
        offlinePanel.visibility = View.GONE
        webView.visibility = View.VISIBLE
        webView.loadUrl(normalized)
    }

    private fun showOffline(message: String) {
        runOnUiThread {
            offlineMessage.text = message
            webView.visibility = View.GONE
            offlinePanel.visibility = View.VISIBLE
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    @Deprecated("Deprecated in Android 13; retained for broad device compatibility")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        if (::webView.isInitialized) {
            webView.stopLoading()
            webView.destroy()
        }
        super.onDestroy()
    }
}
