import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'config/app_theme.dart';
import 'providers/vip_provider.dart';
import 'screens/home_shell.dart';
import 'screens/splash_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const HawassaMesobVipApp());
}

class HawassaMesobVipApp extends StatelessWidget {
  const HawassaMesobVipApp({
    super.key,
    this.initialProvider,
    this.skipSplash = false,
  });

  final VipProvider? initialProvider;
  final bool skipSplash;

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider<VipProvider>(
      create: (_) {
        final provider = initialProvider ?? VipProvider();
        if (initialProvider == null) {
          unawaited(provider.init());
        }
        return provider;
      },
      child: Consumer<VipProvider>(
        builder: (context, provider, _) {
          return MaterialApp(
            debugShowCheckedModeBanner: false,
            title: 'Hawassa MESOB VIP',
            themeMode: provider.isDarkMode ? ThemeMode.dark : ThemeMode.light,
            theme: MesobTheme.lightTheme(),
            darkTheme: MesobTheme.darkTheme(),
            home: skipSplash ? const HomeShell() : const SplashScreen(),
          );
        },
      ),
    );
  }
}
