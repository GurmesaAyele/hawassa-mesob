import 'dart:async';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../config/api_config.dart';
import '../config/app_theme.dart';
import '../l10n/app_strings.dart';

class ChapaCheckoutScreen extends StatefulWidget {
  const ChapaCheckoutScreen({
    super.key,
    required this.checkoutUrl,
    required this.reference,
    required this.language,
    this.onVerifyPayment,
  });

  final String checkoutUrl;
  final String reference;
  final AppLanguage language;
  final Future<bool> Function()? onVerifyPayment;

  @override
  State<ChapaCheckoutScreen> createState() => _ChapaCheckoutScreenState();
}

class _ChapaCheckoutScreenState extends State<ChapaCheckoutScreen>
    with WidgetsBindingObserver {
  late final WebViewController _controller;
  int _progress = 0;
  bool _hasCompleted = false;
  bool _isVerifying = false;
  Timer? _bgVerifyTimer;

  String tr(String key) => AppStrings.get(widget.language, key);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(
        NavigationDelegate(
          onProgress: (progress) {
            if (mounted) setState(() => _progress = progress);
          },
          onPageStarted: _checkForReturnUrl,
          onPageFinished: _checkForReturnUrl,
          onUrlChange: (change) {
            if (change.url != null) {
              _checkForReturnUrl(change.url!);
            }
          },
          onNavigationRequest: (request) {
            if (_isReturnUrl(request.url)) {
              _completeAndClose();
              return NavigationDecision.prevent;
            }
            final uri = Uri.tryParse(request.url);
            if (uri != null &&
                uri.scheme.isNotEmpty &&
                !['http', 'https', 'about', 'data', 'javascript']
                    .contains(uri.scheme.toLowerCase())) {
              _launchExternalScheme(uri);
              return NavigationDecision.prevent;
            }
            return NavigationDecision.navigate;
          },
        ),
      )
      ..loadRequest(Uri.parse(widget.checkoutUrl));

    if (widget.onVerifyPayment != null) {
      _bgVerifyTimer = Timer.periodic(const Duration(seconds: 4), (_) {
        _runBackgroundVerify();
      });
    }
  }

  @override
  void dispose() {
    _bgVerifyTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _runBackgroundVerify();
    }
  }

  Future<void> _launchExternalScheme(Uri uri) async {
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {}
  }

  Future<void> _runBackgroundVerify() async {
    if (_hasCompleted || _isVerifying || widget.onVerifyPayment == null) return;
    _isVerifying = true;
    try {
      final confirmed = await widget.onVerifyPayment!();
      if (confirmed && mounted) {
        _completeAndClose();
      }
    } finally {
      _isVerifying = false;
    }
  }

  Future<void> _handleVerifyNowTap() async {
    if (_hasCompleted) return;
    if (widget.onVerifyPayment != null) {
      setState(() => _isVerifying = true);
      try {
        await widget.onVerifyPayment!();
      } finally {
        if (mounted) setState(() => _isVerifying = false);
      }
    }
    _completeAndClose();
  }

  bool _isReturnUrl(String url) {
    final uri = Uri.tryParse(url);
    if (uri == null) return false;
    final pathLower = uri.path.toLowerCase();
    final hostLower = uri.host.toLowerCase();
    final webHost = Uri.parse(ApiConfig.webClientUrl).host.toLowerCase();
    return pathLower.contains('/vip/payment/callback') ||
        (hostLower.isNotEmpty && hostLower == webHost);
  }

  void _checkForReturnUrl(String url) {
    if (_isReturnUrl(url)) {
      _completeAndClose();
    }
  }

  void _completeAndClose() {
    if (_hasCompleted || !mounted) return;
    _hasCompleted = true;
    Navigator.of(context).pop(true);
  }

  Future<void> _openInExternalBrowser() async {
    final uri = Uri.parse(widget.checkoutUrl);
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: Container(
          decoration: const BoxDecoration(gradient: MesobColors.navbarGradient),
        ),
        foregroundColor: Colors.white,
        leading: IconButton(
          icon: const Icon(Icons.close_rounded),
          tooltip: tr('cancelCheckout'),
          onPressed: () => Navigator.of(context).pop(false),
        ),
        title: Row(
          children: [
            const Icon(Icons.lock_rounded, size: 17, color: MesobColors.goldLight),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    tr('chapaCheckout'),
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                  ),
                  Text(
                    widget.reference,
                    style: const TextStyle(
                      fontSize: 11,
                      color: Colors.white70,
                      fontFamily: 'monospace',
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          TextButton.icon(
            onPressed: _openInExternalBrowser,
            icon: const Icon(Icons.open_in_new_rounded,
                size: 16, color: Colors.white),
            label: Text(
              tr('openExternal'),
              style: const TextStyle(color: Colors.white, fontSize: 11.5),
            ),
          ),
        ],
        bottom: _progress < 100
            ? PreferredSize(
                preferredSize: const Size.fromHeight(3),
                child: LinearProgressIndicator(
                  value: _progress / 100,
                  backgroundColor: Colors.white24,
                  valueColor: const AlwaysStoppedAnimation<Color>(
                    MesobColors.goldLight,
                  ),
                ),
              )
            : null,
      ),
      body: Column(
        children: [
          Expanded(
            child: WebViewWidget(controller: _controller),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
            decoration: const BoxDecoration(
              color: MesobColors.darkCardDeep,
              border: Border(
                top: BorderSide(color: MesobColors.darkBorder),
              ),
            ),
            child: SafeArea(
              top: false,
              child: SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: _isVerifying ? null : _handleVerifyNowTap,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: MesobColors.goldPrimary,
                    foregroundColor: MesobColors.darkCardDeep,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  icon: _isVerifying
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.2,
                            color: MesobColors.darkCardDeep,
                          ),
                        )
                      : const Icon(Icons.verified_rounded, size: 18),
                  label: Text(
                    tr('verifyNow'),
                    style: const TextStyle(
                      fontWeight: FontWeight.w900,
                      fontSize: 13.5,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
