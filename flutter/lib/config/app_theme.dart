import 'package:flutter/material.dart';

class MesobColors {
  // Brand Gold Palette (from VIPTicket.jsx & Navbar.jsx)
  static const Color goldPrimary = Color(0xFFCB9D2A);
  static const Color goldDark = Color(0xFFB8860B);
  static const Color goldLight = Color(0xFFE6CA65);
  static const Color goldAmberText = Color(0xFF92400E);
  static const Color goldSoftBg = Color(0xFFFFFBEB);
  static const Color goldSoftBorder = Color(0xFFFDE68A);

  // Brand Royal Blue Palette (from Navbar.jsx & Hero search bar)
  static const Color bluePrimary = Color(0xFF294491);
  static const Color blueNavbar = Color(0xFF24458F);
  static const Color navyDeep = Color(0xFF1E3A7A);
  static const Color bronzeMid = Color(0xFF8B7355);
  static const Color headerGoldEnd = Color(0xFFD9A520);

  // Dark Mode Surfaces (matching Tailwind dark:#0F1419 & #1E293B)
  static const Color darkBg = Color(0xFF0F1419);
  static const Color darkCardDeep = Color(0xFF0F172A);
  static const Color darkSurface = Color(0xFF1E293B);
  static const Color darkElevated = Color(0xFF334155);
  static const Color darkBorder = Color(0xFF334155);

  // Light Mode Surfaces
  static const Color lightBg = Color(0xFFF9FAFB);
  static const Color lightSurface = Color(0xFFFFFFFF);
  static const Color lightMuted = Color(0xFFF1F5F9);
  static const Color lightBorder = Color(0xFFE2E8F0);
  static const Color slateText = Color(0xFF172033);
  static const Color slateMuted = Color(0xFF64748B);

  // Status Accents
  static const Color emerald = Color(0xFF10B981);
  static const Color emeraldBg = Color(0xFFECFDF5);
  static const Color emeraldText = Color(0xFF047857);
  static const Color emeraldBorder = Color(0xFF34D399);
  static const Color errorRed = Color(0xFFEF4444);
  static const Color warningAmber = Color(0xFFF59E0B);

  // Exact 14 Institution Card colors from InstitutionCard.jsx
  static const List<Color> lightInstitutionColors = [
    Color(0xFFDDFBE8), // 1
    Color(0xFFFFF0DC), // 2
    Color(0xFFF4E8FF), // 3
    Color(0xFFFCE3E4), // 4
    Color(0xFFFFF8C7), // 5
    Color(0xFFFFF8C7), // 6
    Color(0xFFCFF8F1), // 7
    Color(0xFFDCEBFC), // 8
    Color(0xFFDDFBE8), // 9
    Color(0xFFDCEBFC), // 10
    Color(0xFFE2E8FF), // 11
    Color(0xFFFFF0DC), // 12
    Color(0xFFF4E8FF), // 13
    Color(0xFFFCE3E4), // 14
  ];

  static const List<Color> darkInstitutionColors = [
    Color(0xFF12382B), // 1
    Color(0xFF49251D), // 2
    Color(0xFF351954), // 3
    Color(0xFF501D25), // 4
    Color(0xFF452D1B), // 5
    Color(0xFF12383A), // 6
    Color(0xFF1B3066), // 7
    Color(0xFF12382B), // 8
    Color(0xFF203D70), // 9
    Color(0xFF452D1B), // 10
    Color(0xFF12383A), // 11
    Color(0xFF1B3066), // 12
    Color(0xFF12382B), // 13
    Color(0xFF49251D), // 14
  ];

  static const LinearGradient navbarGradient = LinearGradient(
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
    colors: [blueNavbar, navyDeep, bronzeMid, headerGoldEnd],
    stops: [0.0, 0.45, 0.72, 1.0],
  );

  static const LinearGradient vipBannerGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [bluePrimary, darkSurface, goldPrimary],
  );

  static const LinearGradient goldButtonGradient = LinearGradient(
    begin: Alignment.bottomLeft,
    end: Alignment.topRight,
    colors: [goldDark, goldPrimary, goldLight],
  );

  static const LinearGradient passSummaryGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [darkSurface, darkCardDeep],
  );

  static Color parseHexOrFallback(String? hex, Color fallback) {
    if (hex == null || hex.trim().isEmpty) return fallback;
    var cleaned = hex.trim().replaceFirst('#', '');
    if (cleaned.length == 6) cleaned = 'FF$cleaned';
    final parsed = int.tryParse(cleaned, radix: 16);
    return parsed != null ? Color(parsed) : fallback;
  }
}

class MesobTheme {
  static ThemeData darkTheme() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: MesobColors.darkBg,
      colorScheme: const ColorScheme.dark(
        primary: MesobColors.goldPrimary,
        onPrimary: MesobColors.darkCardDeep,
        secondary: MesobColors.bluePrimary,
        onSecondary: Colors.white,
        surface: MesobColors.darkSurface,
        onSurface: Colors.white,
        error: MesobColors.errorRed,
      ),
      cardColor: MesobColors.darkSurface,
      dividerColor: MesobColors.darkBorder,
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFF162030),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: MesobColors.darkBorder, width: 1.5),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: MesobColors.darkBorder, width: 1.5),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: MesobColors.goldPrimary, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: MesobColors.errorRed, width: 1.5),
        ),
      ),
    );
  }

  static ThemeData lightTheme() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      scaffoldBackgroundColor: MesobColors.lightBg,
      colorScheme: const ColorScheme.light(
        primary: MesobColors.goldPrimary,
        onPrimary: MesobColors.darkCardDeep,
        secondary: MesobColors.bluePrimary,
        onSecondary: Colors.white,
        surface: MesobColors.lightSurface,
        onSurface: MesobColors.slateText,
        error: MesobColors.errorRed,
      ),
      cardColor: MesobColors.lightSurface,
      dividerColor: MesobColors.lightBorder,
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFFF8FAFC),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: MesobColors.lightBorder, width: 1.5),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: MesobColors.lightBorder, width: 1.5),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: MesobColors.goldPrimary, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: MesobColors.errorRed, width: 1.5),
        ),
      ),
    );
  }
}
