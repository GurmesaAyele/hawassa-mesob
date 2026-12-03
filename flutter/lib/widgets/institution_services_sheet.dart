import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/api_config.dart';
import '../config/app_theme.dart';
import '../models/vip_models.dart';
import '../providers/vip_provider.dart';

class InstitutionServicesSheet extends StatefulWidget {
  const InstitutionServicesSheet({
    super.key,
    required this.institution,
    required this.onProceed,
  });

  final Institution institution;
  final VoidCallback onProceed;

  @override
  State<InstitutionServicesSheet> createState() =>
      _InstitutionServicesSheetState();
}

class _InstitutionServicesSheetState extends State<InstitutionServicesSheet> {
  final TextEditingController _searchController = TextEditingController();
  String _query = '';
  String? _expandedDetailsId;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<VipProvider>();
    final lang = provider.language;
    final isDark = provider.isDarkMode;
    final inst = widget.institution;
    final instName = inst.localizedName(lang);
    final instDesc = inst.localizedDescription(lang);
    final logoUrl = ApiConfig.resolveMediaUrl(inst.logo);

    final q = _query.trim().toLowerCase();
    final filteredServices = inst.services.where((s) {
      if (q.isEmpty) return true;
      return s.localizedTitle(lang).toLowerCase().contains(q) ||
          s.localizedDescription(lang).toLowerCase().contains(q);
    }).toList();

    final searchHint = lang == AppLanguage.amharic
        ? 'በ$instName ውስጥ አገልግሎት ይፈልጉ...'
        : lang == AppLanguage.sidama
            ? '$instName giddo oosate hasa...'
            : 'Search services in $instName...';

    return DraggableScrollableSheet(
      initialChildSize: 0.88,
      minChildSize: 0.55,
      maxChildSize: 0.95,
      expand: false,
      builder: (context, scrollController) {
        return Container(
          decoration: BoxDecoration(
            color: isDark ? MesobColors.darkSurface : Colors.white,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(26)),
          ),
          child: Column(
            children: [
              // Drag handle + Modal Header matching InstitutionModal.jsx
              Container(
                padding: const EdgeInsets.fromLTRB(20, 12, 12, 14),
                decoration: BoxDecoration(
                  color: isDark ? MesobColors.darkCardDeep : MesobColors.lightMuted,
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(26)),
                  border: Border(
                    bottom: BorderSide(
                      color: isDark ? MesobColors.darkBorder : MesobColors.lightBorder,
                    ),
                  ),
                ),
                child: Column(
                  children: [
                    Container(
                      width: 42,
                      height: 4,
                      margin: const EdgeInsets.only(bottom: 12),
                      decoration: BoxDecoration(
                        color: isDark ? Colors.white24 : Colors.black26,
                        borderRadius: BorderRadius.circular(999),
                      ),
                    ),
                    Row(
                      children: [
                        Container(
                          width: 48,
                          height: 48,
                          padding: const EdgeInsets.all(6),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(12),
                            boxShadow: const [
                              BoxShadow(
                                color: Color(0x18000000),
                                blurRadius: 6,
                              ),
                            ],
                          ),
                          child: logoUrl.isNotEmpty
                              ? Image.network(
                                  logoUrl,
                                  fit: BoxFit.contain,
                                  errorBuilder: (_, _, _) => Center(
                                    child: Text(
                                      instName.isNotEmpty ? instName[0] : '?',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w900,
                                        color: MesobColors.bluePrimary,
                                      ),
                                    ),
                                  ),
                                )
                              : Center(
                                  child: Text(
                                    instName.isNotEmpty ? instName[0] : '?',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w900,
                                      color: MesobColors.bluePrimary,
                                    ),
                                  ),
                                ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                instName,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 16.5,
                                  fontWeight: FontWeight.w800,
                                  color: isDark ? Colors.white : MesobColors.slateText,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Wrap(
                                spacing: 8,
                                runSpacing: 4,
                                children: [
                                  if (inst.floorRoomNumber != null &&
                                      inst.floorRoomNumber!.isNotEmpty)
                                    Text(
                                      inst.floorRoomNumber!,
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        color: MesobColors.goldPrimary,
                                      ),
                                    ),
                                  if (provider.selectedServices.isNotEmpty)
                                    Text(
                                      '• ${provider.selectedServices.length} ${provider.tr('servicesSelected')}',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                        color: isDark
                                            ? Colors.white60
                                            : MesobColors.slateMuted,
                                      ),
                                    ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(context).pop(),
                          icon: const Icon(Icons.close_rounded),
                        ),
                      ],
                    ),
                  ],
                ),
              ),

              // Search & List
              Expanded(
                child: ListView(
                  controller: scrollController,
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                  children: [
                    if (instDesc.isNotEmpty) ...[
                      Text(
                        instDesc,
                        style: TextStyle(
                          fontSize: 13,
                          height: 1.4,
                          color: isDark ? Colors.white70 : MesobColors.slateMuted,
                        ),
                      ),
                      const SizedBox(height: 14),
                    ],

                    // Royal Blue Pill Search Bar matching InstitutionModal.jsx
                    Container(
                      decoration: BoxDecoration(
                        color: MesobColors.bluePrimary,
                        borderRadius: BorderRadius.circular(999),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x28294491),
                            blurRadius: 10,
                            offset: Offset(0, 4),
                          ),
                        ],
                      ),
                      child: TextField(
                        controller: _searchController,
                        onChanged: (val) => setState(() => _query = val),
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                        ),
                        decoration: InputDecoration(
                          filled: false,
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          hintText: searchHint,
                          hintStyle: TextStyle(
                            color: Colors.white.withValues(alpha: 0.78),
                            fontSize: 13.5,
                          ),
                          prefixIcon: const Icon(
                            Icons.search_rounded,
                            color: Colors.white,
                          ),
                          suffixIcon: _query.isNotEmpty
                              ? IconButton(
                                  icon: const Icon(
                                    Icons.close_rounded,
                                    color: Colors.white70,
                                    size: 18,
                                  ),
                                  onPressed: () {
                                    _searchController.clear();
                                    setState(() => _query = '');
                                  },
                                )
                              : null,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 18,
                            vertical: 14,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),

                    if (filteredServices.isEmpty)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 36),
                        child: Column(
                          children: [
                            Icon(
                              Icons.assignment_outlined,
                              size: 48,
                              color: isDark ? Colors.white30 : Colors.black26,
                            ),
                            const SizedBox(height: 10),
                            Text(
                              provider.tr('noServices'),
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                                color: isDark
                                    ? Colors.white60
                                    : MesobColors.slateMuted,
                              ),
                            ),
                          ],
                        ),
                      )
                    else
                      ...filteredServices.map((service) {
                        final selected = provider.isServiceSelected(service.id);
                        final isExpanded = _expandedDetailsId == service.id;
                        final reqs = service.localizedRequirements(lang);
                        final desc = service.localizedDescription(lang);

                        return Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          decoration: BoxDecoration(
                            color: selected
                                ? MesobColors.goldPrimary.withValues(alpha: isDark ? 0.16 : 0.10)
                                : (isDark
                                    ? MesobColors.darkElevated.withValues(alpha: 0.7)
                                    : MesobColors.lightMuted),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: selected
                                  ? MesobColors.goldPrimary
                                  : Colors.transparent,
                              width: 1.8,
                            ),
                          ),
                          child: InkWell(
                            borderRadius: BorderRadius.circular(16),
                            onTap: () => provider.toggleServiceSelection(service, inst),
                            child: Padding(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    crossAxisAlignment: CrossAxisAlignment.center,
                                    children: [
                                      // Gold Checkbox
                                      AnimatedContainer(
                                        duration: const Duration(milliseconds: 180),
                                        width: 26,
                                        height: 26,
                                        decoration: BoxDecoration(
                                          color: selected
                                              ? MesobColors.goldPrimary
                                              : Colors.transparent,
                                          borderRadius: BorderRadius.circular(8),
                                          border: Border.all(
                                            color: selected
                                                ? MesobColors.goldPrimary
                                                : (isDark
                                                    ? Colors.white38
                                                    : Colors.black38),
                                            width: 2,
                                          ),
                                        ),
                                        child: Icon(
                                          selected ? Icons.check_rounded : Icons.add_rounded,
                                          size: 16,
                                          color: selected
                                              ? MesobColors.darkCardDeep
                                              : (isDark ? Colors.white54 : Colors.black45),
                                        ),
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              service.localizedTitle(lang),
                                              style: TextStyle(
                                                fontSize: 14.5,
                                                fontWeight: FontWeight.w700,
                                                color: isDark
                                                    ? Colors.white
                                                    : MesobColors.slateText,
                                              ),
                                            ),
                                            const SizedBox(height: 4),
                                            Wrap(
                                              spacing: 8,
                                              runSpacing: 4,
                                              children: [
                                                _InfoChip(
                                                  label: service.estimatedFee == null
                                                      ? provider.tr('serviceFee')
                                                      : service.estimatedFee == 0
                                                          ? provider.tr('free')
                                                          : '${service.estimatedFee} ${provider.tr('currency')}',
                                                  isDark: isDark,
                                                ),
                                                if (service.processingDays != null)
                                                  _InfoChip(
                                                    label:
                                                        '${service.processingDays} ${service.processingDays == 1 ? provider.tr('day') : provider.tr('days')}',
                                                    isDark: isDark,
                                                  ),
                                              ],
                                            ),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 10,
                                          vertical: 6,
                                        ),
                                        decoration: BoxDecoration(
                                          color: selected
                                              ? MesobColors.goldPrimary
                                              : (isDark
                                                  ? Colors.white10
                                                  : Colors.black.withValues(alpha: 0.08)),
                                          borderRadius: BorderRadius.circular(999),
                                        ),
                                        child: Text(
                                          selected
                                              ? '✓ ${provider.tr('selectedForVIP')}'
                                              : '+ VIP',
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w800,
                                            color: selected
                                                ? MesobColors.darkCardDeep
                                                : (isDark
                                                    ? Colors.white70
                                                    : MesobColors.slateText),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),

                                  // Optional expandable requirements & description
                                  if (desc.isNotEmpty || reqs.isNotEmpty) ...[
                                    const SizedBox(height: 8),
                                    GestureDetector(
                                      onTap: () {
                                        setState(() {
                                          _expandedDetailsId =
                                              isExpanded ? null : service.id;
                                        });
                                      },
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Icon(
                                            isExpanded
                                                ? Icons.keyboard_arrow_up_rounded
                                                : Icons.info_outline_rounded,
                                            size: 15,
                                            color: MesobColors.goldPrimary,
                                          ),
                                          const SizedBox(width: 4),
                                          Text(
                                            provider.tr('viewDetails'),
                                            style: const TextStyle(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w700,
                                              color: MesobColors.goldPrimary,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    if (isExpanded) ...[
                                      const SizedBox(height: 8),
                                      Container(
                                        width: double.infinity,
                                        padding: const EdgeInsets.all(10),
                                        decoration: BoxDecoration(
                                          color: isDark
                                              ? MesobColors.darkCardDeep.withValues(alpha: 0.65)
                                              : Colors.white,
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            if (desc.isNotEmpty)
                                              Text(
                                                desc,
                                                style: TextStyle(
                                                  fontSize: 12,
                                                  height: 1.4,
                                                  color: isDark
                                                      ? Colors.white70
                                                      : MesobColors.slateMuted,
                                                ),
                                              ),
                                            if (reqs.isNotEmpty) ...[
                                              if (desc.isNotEmpty)
                                                const SizedBox(height: 8),
                                              Text(
                                                '${provider.tr('requiredDocuments')}:',
                                                style: TextStyle(
                                                  fontSize: 11.5,
                                                  fontWeight: FontWeight.w800,
                                                  color: isDark
                                                      ? MesobColors.goldLight
                                                      : MesobColors.bluePrimary,
                                                ),
                                              ),
                                              const SizedBox(height: 4),
                                              ...reqs.map(
                                                (req) => Padding(
                                                  padding: const EdgeInsets.only(bottom: 3),
                                                  child: Row(
                                                    crossAxisAlignment:
                                                        CrossAxisAlignment.start,
                                                    children: [
                                                      const Text(
                                                        '• ',
                                                        style: TextStyle(
                                                          color: MesobColors.goldPrimary,
                                                          fontWeight: FontWeight.w900,
                                                        ),
                                                      ),
                                                      Expanded(
                                                        child: Text(
                                                          req,
                                                          style: TextStyle(
                                                            fontSize: 12,
                                                            color: isDark
                                                                ? Colors.white70
                                                                : MesobColors.slateText,
                                                          ),
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                      ),
                                    ],
                                  ],
                                ],
                              ),
                            ),
                          ),
                        );
                      }),
                  ],
                ),
              ),

              // Sticky Footer Proceed Button
              if (provider.selectedServices.isNotEmpty)
                Container(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                  decoration: BoxDecoration(
                    color: isDark ? MesobColors.darkCardDeep : MesobColors.lightMuted,
                    border: Border(
                      top: BorderSide(
                        color: isDark ? MesobColors.darkBorder : MesobColors.lightBorder,
                      ),
                    ),
                  ),
                  child: SafeArea(
                    top: false,
                    child: SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: () {
                          Navigator.of(context).pop();
                          widget.onProceed();
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: MesobColors.goldPrimary,
                          foregroundColor: MesobColors.darkCardDeep,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                          elevation: 3,
                        ),
                        icon: const Icon(Icons.arrow_forward_rounded, size: 20),
                        label: Text(
                          '${provider.tr('proceedWithSelected')} (${provider.selectedServices.length})',
                          style: const TextStyle(
                            fontWeight: FontWeight.w900,
                            fontSize: 14.5,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _InfoChip extends StatelessWidget {
  const _InfoChip({required this.label, required this.isDark});
  final String label;
  final bool isDark;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
      decoration: BoxDecoration(
        color: isDark
            ? Colors.white.withValues(alpha: 0.08)
            : Colors.black.withValues(alpha: 0.05),
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: isDark ? Colors.white70 : MesobColors.slateMuted,
        ),
      ),
    );
  }
}
