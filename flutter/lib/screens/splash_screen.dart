import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/vip_provider.dart';
import 'home_shell.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({
    super.key,
    this.displayDuration = const Duration(milliseconds: 900),
  });

  final Duration displayDuration;

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  Timer? _navTimer;
  bool _navigated = false;

  @override
  void initState() {
    super.initState();
    _navTimer = Timer(widget.displayDuration, _goToHome);
  }

  @override
  void dispose() {
    _navTimer?.cancel();
    super.dispose();
  }

  void _goToHome() {
    if (_navigated || !mounted) return;
    _navigated = true;
    Navigator.of(context).pushReplacement(
      PageRouteBuilder<void>(
        transitionDuration: const Duration(milliseconds: 280),
        pageBuilder: (_, _, _) => const HomeShell(),
        transitionsBuilder: (_, animation, _, child) => FadeTransition(
          opacity: animation,
          child: child,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<VipProvider>();
    final screenHeight = MediaQuery.sizeOf(context).height;
    const logoSize = 172.0;

    return Scaffold(
      backgroundColor: MesobColors.blueNavbar,
      body: Stack(
        fit: StackFit.expand,
        children: [
          // Top welcome header & gold VIP pill
          Positioned(
            top: 88,
            left: 24,
            right: 24,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  provider.tr('welcomeHeader'),
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 25,
                    fontWeight: FontWeight.w900,
                    height: 1.22,
                    letterSpacing: 0.2,
                  ),
                ),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: MesobColors.goldPrimary,
                    borderRadius: BorderRadius.circular(999),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x33000000),
                        blurRadius: 8,
                        offset: Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Text(
                    provider.tr('vipFastTrack'),
                    style: const TextStyle(
                      color: MesobColors.darkCardDeep,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 1.1,
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Exact dead-center logo matching native StartingWindow position & size
          Center(
            child: SizedBox(
              width: logoSize,
              height: logoSize,
              child: ClipOval(
                child: Image.asset(
                  'assets/images/favicon.png',
                  fit: BoxFit.cover,
                ),
              ),
            ),
          ),

          // Brand Title & Subtitle directly below center logo
          Positioned(
            top: (screenHeight / 2) + (logoSize / 2) + 18,
            left: 24,
            right: 24,
            child: const Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'HAWASSA MESOB',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 24,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 1.0,
                  ),
                ),
                SizedBox(height: 4),
                Text(
                  'ONE STOP SERVICE CENTER',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: MesobColors.goldLight,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.6,
                  ),
                ),
              ],
            ),
          ),

          const Positioned(
            bottom: 42,
            left: 0,
            right: 0,
            child: Center(
              child: SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(
                  strokeWidth: 2.5,
                  color: MesobColors.goldLight,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
