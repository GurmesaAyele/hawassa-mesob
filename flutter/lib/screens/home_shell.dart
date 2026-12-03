import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/vip_provider.dart';
import '../widgets/mesob_header.dart';
import 'live_queue_screen.dart';
import 'my_passes_screen.dart';
import 'vip_booking_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  final Set<int> _visitedTabs = {0};

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<VipProvider>();
    final isDark = provider.isDarkMode;
    _visitedTabs.add(provider.activeTabIndex);

    return Scaffold(
      body: Column(
        children: [
          const MesobHeader(),
          Expanded(
            child: IndexedStack(
              index: provider.activeTabIndex,
              children: [
                const VipBookingScreen(),
                _visitedTabs.contains(1)
                    ? const MyPassesScreen()
                    : const SizedBox.shrink(),
                _visitedTabs.contains(2)
                    ? const LiveQueueScreen()
                    : const SizedBox.shrink(),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: isDark ? MesobColors.darkCardDeep : Colors.white,
          border: Border(
            top: BorderSide(
              color: isDark ? MesobColors.darkBorder : MesobColors.lightBorder,
            ),
          ),
        ),
        child: NavigationBar(
          height: 66,
          backgroundColor: isDark ? MesobColors.darkCardDeep : Colors.white,
          indicatorColor: MesobColors.goldPrimary.withValues(alpha: 0.22),
          selectedIndex: provider.activeTabIndex,
          onDestinationSelected: provider.setTabIndex,
          destinations: [
            NavigationDestination(
              icon: const Icon(Icons.confirmation_number_outlined),
              selectedIcon: const Icon(
                Icons.confirmation_number_rounded,
                color: MesobColors.goldPrimary,
              ),
              label: provider.tr('tabBookVip'),
            ),
            NavigationDestination(
              icon: Badge(
                isLabelVisible: provider.savedPasses.isNotEmpty,
                label: Text('${provider.savedPasses.length}'),
                backgroundColor: MesobColors.goldPrimary,
                textColor: MesobColors.darkCardDeep,
                child: const Icon(Icons.qr_code_2_outlined),
              ),
              selectedIcon: Badge(
                isLabelVisible: provider.savedPasses.isNotEmpty,
                label: Text('${provider.savedPasses.length}'),
                backgroundColor: MesobColors.goldPrimary,
                textColor: MesobColors.darkCardDeep,
                child: const Icon(
                  Icons.qr_code_2_rounded,
                  color: MesobColors.goldPrimary,
                ),
              ),
              label: provider.tr('tabMyPasses'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.live_tv_outlined),
              selectedIcon: const Icon(
                Icons.live_tv_rounded,
                color: MesobColors.goldPrimary,
              ),
              label: provider.tr('tabLiveQueue'),
            ),
          ],
        ),
      ),
    );
  }
}
