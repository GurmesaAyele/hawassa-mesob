import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/vip_provider.dart';

class LiveQueueScreen extends StatelessWidget {
  const LiveQueueScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<VipProvider>();
    final isDark = provider.isDarkMode;
    final avail = provider.queueAvailability;
    final counters = provider.dashboardCounters;

    return RefreshIndicator(
      color: MesobColors.goldPrimary,
      onRefresh: provider.loadLiveDashboard,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          // Live Banner Card matching VIPPublicDashboard.jsx
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: MesobColors.vipBannerGradient,
              borderRadius: BorderRadius.circular(22),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x30000000),
                  blurRadius: 14,
                  offset: Offset(0, 5),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Image.asset(
                      'assets/images/hawasssa_mesob.png',
                      height: 36,
                      fit: BoxFit.contain,
                    ),
                    const Spacer(),
                    IconButton(
                      onPressed: provider.loadLiveDashboard,
                      icon: const Icon(Icons.refresh_rounded, color: Colors.white),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  provider.tr('liveQueueTitle'),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 8),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.28),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.circle,
                        size: 9,
                        color: (avail?.acceptingCustomers ?? true)
                            ? const Color(0xFF34D399)
                            : MesobColors.errorRed,
                      ),
                      const SizedBox(width: 6),
                      Text(
                        (avail?.acceptingCustomers ?? true)
                            ? provider.tr('openStatus')
                            : provider.tr('closedStatus'),
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // Live Metrics Row
          if (avail != null) ...[
            GridView.count(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisCount: 2,
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              childAspectRatio: 2.1,
              children: [
                _MetricCard(
                  label: provider.tr('placesRemaining'),
                  value: '${avail.placesRemaining}',
                  accent: MesobColors.goldPrimary,
                  isDark: isDark,
                ),
                _MetricCard(
                  label: provider.tr('waitingNow'),
                  value: '${avail.customersWaiting}',
                  accent: MesobColors.bluePrimary,
                  isDark: isDark,
                ),
                _MetricCard(
                  label: provider.tr('servingNow'),
                  value: '${avail.customersServing}',
                  accent: MesobColors.emerald,
                  isDark: isDark,
                ),
                _MetricCard(
                  label: provider.tr('completedToday'),
                  value: '${avail.customersCompletedToday}',
                  accent: const Color(0xFF8B5CF6),
                  isDark: isDark,
                ),
              ],
            ),
            const SizedBox(height: 18),
          ],

          if (provider.isLoadingDashboard && counters.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 40),
              child: Center(
                child: CircularProgressIndicator(color: MesobColors.goldPrimary),
              ),
            )
          else if (provider.dashboardError != null && counters.isEmpty)
            Center(
              child: Text(
                provider.dashboardError!,
                style: const TextStyle(color: MesobColors.errorRed),
              ),
            )
          else
            ...counters.map((counter) {
              final hasPending = counter.pendingCount > 0;
              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: isDark ? MesobColors.darkSurface : Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: hasPending
                        ? MesobColors.goldPrimary
                        : (isDark
                            ? MesobColors.darkBorder
                            : MesobColors.lightBorder),
                    width: hasPending ? 1.8 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            counter.institutionName,
                            style: TextStyle(
                              fontSize: 14.5,
                              fontWeight: FontWeight.w800,
                              color:
                                  isDark ? Colors.white : MesobColors.slateText,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${counter.roomNumber} • ${counter.staffName}',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: isDark
                                  ? Colors.white60
                                  : MesobColors.slateMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: hasPending
                            ? MesobColors.goldPrimary
                            : (isDark
                                ? MesobColors.darkElevated
                                : MesobColors.lightMuted),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Center(
                        child: Text(
                          '${counter.pendingCount}',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w900,
                            color: hasPending
                                ? MesobColors.darkCardDeep
                                : (isDark
                                    ? Colors.white54
                                    : MesobColors.slateMuted),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}

class _MetricCard extends StatelessWidget {
  const _MetricCard({
    required this.label,
    required this.value,
    required this.accent,
    required this.isDark,
  });

  final String label;
  final String value;
  final Color accent;
  final bool isDark;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: isDark ? MesobColors.darkSurface : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: accent.withValues(alpha: 0.45),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            value,
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w900,
              color: accent,
            ),
          ),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              color: isDark ? Colors.white70 : MesobColors.slateMuted,
            ),
          ),
        ],
      ),
    );
  }
}
