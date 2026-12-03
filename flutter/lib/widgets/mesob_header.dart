import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/api_config.dart';
import '../config/app_theme.dart';
import '../providers/vip_provider.dart';

class MesobHeader extends StatefulWidget {
  const MesobHeader({super.key});

  @override
  State<MesobHeader> createState() => _MesobHeaderState();
}

class _MesobHeaderState extends State<MesobHeader>
    with SingleTickerProviderStateMixin {
  late final AnimationController _spinController;

  @override
  void initState() {
    super.initState();
    _spinController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 8),
    )..repeat();
  }

  @override
  void dispose() {
    _spinController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<VipProvider>();
    final isDark = provider.isDarkMode;

    return Container(
      decoration: const BoxDecoration(
        gradient: MesobColors.navbarGradient,
        boxShadow: [
          BoxShadow(
            color: Color(0x33000000),
            blurRadius: 12,
            offset: Offset(0, 4),
          ),
        ],
      ),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(
            children: [
              // Slowly rotating circular Hawassa MESOB logo matching Navbar.jsx
              RotationTransition(
                turns: _spinController,
                child: Container(
                  width: 48,
                  height: 48,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: Color(0x40000000),
                        blurRadius: 6,
                      ),
                    ],
                  ),
                  foregroundDecoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: Colors.white.withValues(alpha: 0.45),
                      width: 1.5,
                    ),
                  ),
                  child: ClipOval(
                    child: Image.asset(
                      'assets/images/favicon.png',
                      fit: BoxFit.cover,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      provider.tr('centerName'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                        letterSpacing: 0.2,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: MesobColors.goldPrimary,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            provider.tr('vipFastTrack'),
                            style: const TextStyle(
                              color: MesobColors.darkCardDeep,
                              fontWeight: FontWeight.w900,
                              fontSize: 9.5,
                              letterSpacing: 0.6,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              // Dark/Light Mode Toggle
              Material(
                color: isDark ? const Color(0xFF374151) : Colors.white,
                shape: const CircleBorder(),
                elevation: 2,
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: provider.toggleDarkMode,
                  child: Padding(
                    padding: const EdgeInsets.all(8),
                    child: Icon(
                      isDark ? Icons.wb_sunny_rounded : Icons.nightlight_round,
                      size: 18,
                      color: isDark ? Colors.white : MesobColors.slateText,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              // Language Selector Pill
              PopupMenuButton<AppLanguage>(
                onSelected: provider.setLanguage,
                offset: const Offset(0, 44),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
                itemBuilder: (context) => AppLanguage.values
                    .map(
                      (lang) => PopupMenuItem<AppLanguage>(
                        value: lang,
                        child: Row(
                          children: [
                            Text(
                              lang.shortLabel,
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                color: lang == provider.language
                                    ? MesobColors.goldPrimary
                                    : null,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Text(
                              lang == AppLanguage.english
                                  ? 'English'
                                  : lang == AppLanguage.amharic
                                      ? 'አማርኛ'
                                      : 'Sidaamu Afoo',
                            ),
                            if (lang == provider.language) ...[
                              const Spacer(),
                              const Icon(
                                Icons.check_circle,
                                size: 16,
                                color: MesobColors.goldPrimary,
                              ),
                            ],
                          ],
                        ),
                      ),
                    )
                    .toList(),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 11,
                    vertical: 7,
                  ),
                  decoration: BoxDecoration(
                    color: isDark ? const Color(0xFF374151) : Colors.white,
                    borderRadius: BorderRadius.circular(999),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x22000000),
                        blurRadius: 4,
                        offset: Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.language_rounded,
                        size: 15,
                        color: isDark ? MesobColors.goldLight : MesobColors.bluePrimary,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        provider.language.shortLabel,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: isDark ? Colors.white : MesobColors.slateText,
                        ),
                      ),
                      const SizedBox(width: 2),
                      Icon(
                        Icons.keyboard_arrow_down_rounded,
                        size: 16,
                        color: isDark ? Colors.white70 : MesobColors.slateMuted,
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
