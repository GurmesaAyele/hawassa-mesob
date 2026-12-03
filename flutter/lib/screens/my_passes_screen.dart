import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../models/vip_models.dart';
import '../providers/vip_provider.dart';
import '../widgets/vip_ticket_pass_card.dart';

class MyPassesScreen extends StatefulWidget {
  const MyPassesScreen({super.key});

  @override
  State<MyPassesScreen> createState() => _MyPassesScreenState();
}

class _MyPassesScreenState extends State<MyPassesScreen> {
  final _formKey = GlobalKey<FormState>();
  final _refController = TextEditingController();
  final _phoneController = TextEditingController();

  @override
  void initState() {
    super.initState();
    final provider = context.read<VipProvider>();
    if (provider.citizenPhone.isNotEmpty) {
      _phoneController.text = provider.citizenPhone;
    }
  }

  @override
  void dispose() {
    _refController.dispose();
    _phoneController.dispose();
    super.dispose();
  }

  void _openPassModal(VipPaymentStatus pass) {
    final provider = context.read<VipProvider>();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => DraggableScrollableSheet(
        initialChildSize: 0.9,
        maxChildSize: 0.95,
        minChildSize: 0.5,
        expand: false,
        builder: (ctx, scrollCtrl) => Container(
          decoration: BoxDecoration(
            color: provider.isDarkMode ? MesobColors.darkBg : MesobColors.lightBg,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(26)),
          ),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 14, 12, 6),
                child: Row(
                  children: [
                    Text(
                      pass.applicationReference,
                      style: TextStyle(
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.w900,
                        fontSize: 16,
                        color: provider.isDarkMode
                            ? Colors.white
                            : MesobColors.slateText,
                      ),
                    ),
                    const Spacer(),
                    IconButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      icon: const Icon(Icons.close_rounded),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: SingleChildScrollView(
                  controller: scrollCtrl,
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 30),
                  child: VipTicketPassCard(
                    pass: pass,
                    language: provider.language,
                    isDarkMode: provider.isDarkMode,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<VipProvider>();
    final isDark = provider.isDarkMode;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
      children: [
        // Track Existing Application Card
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: isDark ? MesobColors.darkSurface : Colors.white,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(
              color: isDark ? MesobColors.darkBorder : MesobColors.lightBorder,
            ),
            boxShadow: const [
              BoxShadow(
                color: Color(0x14000000),
                blurRadius: 12,
                offset: Offset(0, 4),
              ),
            ],
          ),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: MesobColors.bluePrimary.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.qr_code_scanner_rounded,
                        color: MesobColors.goldPrimary,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            provider.tr('trackTitle'),
                            style: TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w800,
                              color: isDark ? Colors.white : MesobColors.slateText,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            provider.tr('trackSubtitle'),
                            style: TextStyle(
                              fontSize: 12,
                              color: isDark ? Colors.white60 : MesobColors.slateMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _refController,
                  textCapitalization: TextCapitalization.characters,
                  decoration: InputDecoration(
                    labelText: provider.tr('applicationReference'),
                    hintText: provider.tr('referencePlaceholder'),
                    prefixIcon: const Icon(Icons.confirmation_number_outlined),
                  ),
                  validator: (val) => (val == null || val.trim().isEmpty)
                      ? 'Reference is required'
                      : null,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  decoration: InputDecoration(
                    labelText: provider.tr('citizenPhone'),
                    hintText: provider.tr('citizenPhonePlaceholder'),
                    prefixIcon: const Icon(Icons.phone_outlined),
                  ),
                  validator: (val) => (val == null || val.trim().isEmpty)
                      ? 'Phone number is required'
                      : null,
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: provider.isTracking
                        ? null
                        : () {
                            if (_formKey.currentState?.validate() ?? false) {
                              provider.trackTicket(
                                reference: _refController.text,
                                phone: _phoneController.text,
                              );
                            }
                          },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: MesobColors.goldPrimary,
                      foregroundColor: MesobColors.darkCardDeep,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    icon: provider.isTracking
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2.2,
                              color: MesobColors.darkCardDeep,
                            ),
                          )
                        : const Icon(Icons.search_rounded),
                    label: Text(
                      provider.tr('trackBtn'),
                      style: const TextStyle(
                        fontWeight: FontWeight.w900,
                        fontSize: 14.5,
                      ),
                    ),
                  ),
                ),

                if (provider.trackError != null) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: MesobColors.errorRed.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: MesobColors.errorRed.withValues(alpha: 0.4),
                      ),
                    ),
                    child: Text(
                      provider.trackError!,
                      style: const TextStyle(
                        color: MesobColors.errorRed,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],

                if (provider.trackedTicket != null) ...[
                  const SizedBox(height: 18),
                  if (provider.trackedTicket!.queueDisplay != null)
                    Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: MesobColors.emerald.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: MesobColors.emerald),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.confirmation_number_rounded,
                              color: MesobColors.emerald),
                          const SizedBox(width: 8),
                          Text(
                            'Queue Ticket: ${provider.trackedTicket!.queueDisplay}',
                            style: const TextStyle(
                              fontWeight: FontWeight.w900,
                              color: MesobColors.emerald,
                            ),
                          ),
                        ],
                      ),
                    ),
                  VipTicketPassCard(
                    pass: provider.trackedTicket!,
                    language: provider.language,
                    isDarkMode: isDark,
                    showZoomToolbar: false,
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 22),

        // Saved VIP Passes Wallet
        Text(
          provider.tr('savedPassesTitle'),
          style: TextStyle(
            fontSize: 17,
            fontWeight: FontWeight.w900,
            color: isDark ? Colors.white : MesobColors.slateText,
          ),
        ),
        const SizedBox(height: 10),

        if (provider.savedPasses.isEmpty)
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: isDark ? MesobColors.darkSurface : Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: isDark ? MesobColors.darkBorder : MesobColors.lightBorder,
              ),
            ),
            child: Column(
              children: [
                Icon(
                  Icons.confirmation_number_outlined,
                  size: 44,
                  color: isDark ? Colors.white30 : Colors.black26,
                ),
                const SizedBox(height: 10),
                Text(
                  provider.tr('noSavedPasses'),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 13,
                    height: 1.45,
                    color: isDark ? Colors.white60 : MesobColors.slateMuted,
                  ),
                ),
              ],
            ),
          )
        else
          ...provider.savedPasses.map(
            (pass) => Container(
              margin: const EdgeInsets.only(bottom: 10),
              decoration: BoxDecoration(
                color: isDark ? MesobColors.darkSurface : Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(
                  color: MesobColors.goldPrimary.withValues(alpha: 0.55),
                  width: 1.5,
                ),
              ),
              child: ListTile(
                onTap: () => _openPassModal(pass),
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                leading: Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    gradient: MesobColors.goldButtonGradient,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(
                    Icons.qr_code_2_rounded,
                    color: MesobColors.darkCardDeep,
                    size: 26,
                  ),
                ),
                title: Text(
                  pass.applicationReference,
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w900,
                    fontSize: 14.5,
                    color: isDark ? Colors.white : MesobColors.slateText,
                  ),
                ),
                subtitle: Text(
                  '${pass.services.length} ${provider.tr('servicesSelected')} • ${pass.amount} ${pass.currency}',
                  style: TextStyle(
                    fontSize: 12,
                    color: isDark ? Colors.white60 : MesobColors.slateMuted,
                  ),
                ),
                trailing: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                  decoration: BoxDecoration(
                    color: MesobColors.emeraldBg,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: MesobColors.emeraldBorder),
                  ),
                  child: Text(
                    pass.isConfirmed ? provider.tr('confirmed') : pass.ticketStatus,
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: MesobColors.emeraldText,
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}
