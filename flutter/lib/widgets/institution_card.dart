import 'package:flutter/material.dart';
import '../config/api_config.dart';
import '../config/app_theme.dart';
import '../models/vip_models.dart';

class InstitutionCard extends StatelessWidget {
  const InstitutionCard({
    super.key,
    required this.institution,
    required this.index,
    required this.language,
    required this.isDarkMode,
    required this.selectedCount,
    required this.onTap,
  });

  final Institution institution;
  final int index;
  final AppLanguage language;
  final bool isDarkMode;
  final int selectedCount;
  final VoidCallback onTap;

  Color _cardBackground() {
    final palette = isDarkMode
        ? MesobColors.darkInstitutionColors
        : MesobColors.lightInstitutionColors;
    final fallback = palette[index % palette.length];
    return isDarkMode
        ? fallback
        : MesobColors.parseHexOrFallback(institution.bgColor, fallback);
  }

  @override
  Widget build(BuildContext context) {
    final bgColor = _cardBackground();
    final textColor = isDarkMode ? Colors.white : MesobColors.slateText;
    final subTextColor =
        isDarkMode ? Colors.white.withValues(alpha: 0.78) : MesobColors.slateMuted;
    final name = institution.localizedName(language);
    final logoUrl = ApiConfig.resolveMediaUrl(institution.logo);
    final availableCount = institution.services.isNotEmpty
        ? institution.services.length
        : institution.serviceCount;

    return Material(
      color: bgColor,
      borderRadius: BorderRadius.circular(20),
      elevation: isDarkMode ? 3 : 2,
      shadowColor: Colors.black.withValues(alpha: 0.25),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: selectedCount > 0
                  ? MesobColors.goldPrimary
                  : (isDarkMode
                      ? Colors.white.withValues(alpha: 0.14)
                      : Colors.black.withValues(alpha: 0.07)),
              width: selectedCount > 0 ? 2.2 : 1,
            ),
          ),
          padding: const EdgeInsets.all(14),
          child: Stack(
            children: [
              Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  // White logo frame matching InstitutionCard.jsx
                  Container(
                    width: 68,
                    height: 68,
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.10),
                          blurRadius: 8,
                          offset: const Offset(0, 3),
                        ),
                      ],
                    ),
                    child: logoUrl.isNotEmpty
                        ? Image.network(
                            logoUrl,
                            fit: BoxFit.contain,
                            errorBuilder: (_, _, _) => _FallbackMonogram(name),
                          )
                        : _FallbackMonogram(name),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    name,
                    textAlign: TextAlign.center,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: textColor,
                      fontWeight: FontWeight.w800,
                      fontSize: 13.5,
                      height: 1.25,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 9,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: isDarkMode
                          ? Colors.white.withValues(alpha: 0.12)
                          : Colors.black.withValues(alpha: 0.06),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      '$availableCount ${availableCount == 1 ? 'VIP service' : 'VIP services'}',
                      style: TextStyle(
                        color: subTextColor,
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              if (selectedCount > 0)
                Positioned(
                  top: 0,
                  right: 0,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: MesobColors.goldPrimary,
                      borderRadius: BorderRadius.circular(999),
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x33000000),
                          blurRadius: 4,
                        ),
                      ],
                    ),
                    child: Text(
                      '✓ $selectedCount',
                      style: const TextStyle(
                        color: MesobColors.darkCardDeep,
                        fontSize: 11,
                        fontWeight: FontWeight.w900,
                      ),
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

class _FallbackMonogram extends StatelessWidget {
  const _FallbackMonogram(this.name);
  final String name;

  @override
  Widget build(BuildContext context) {
    final letter = name.trim().isNotEmpty ? name.trim()[0].toUpperCase() : '?';
    return Center(
      child: Text(
        letter,
        style: const TextStyle(
          color: MesobColors.bluePrimary,
          fontSize: 26,
          fontWeight: FontWeight.w900,
        ),
      ),
    );
  }
}
