import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/api_config.dart';
import '../config/app_theme.dart';
import '../models/vip_models.dart';
import '../providers/vip_provider.dart';
import '../widgets/institution_card.dart';
import '../widgets/institution_services_sheet.dart';
import '../widgets/vip_ticket_pass_card.dart';
import 'chapa_checkout_screen.dart';

class VipBookingScreen extends StatefulWidget {
  const VipBookingScreen({super.key});

  @override
  State<VipBookingScreen> createState() => _VipBookingScreenState();
}

class _VipBookingScreenState extends State<VipBookingScreen>
    with WidgetsBindingObserver {
  final TextEditingController _searchController = TextEditingController();
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameController;
  late final TextEditingController _phoneController;
  late final TextEditingController _emailController;
  late final TextEditingController _purposeController;
  bool _cartExpanded = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final provider = context.read<VipProvider>();
    _nameController = TextEditingController(text: provider.citizenName);
    _phoneController = TextEditingController(text: provider.citizenPhone);
    _emailController = TextEditingController(text: provider.citizenEmail);
    _purposeController = TextEditingController(text: provider.purpose);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _searchController.dispose();
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _purposeController.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      final provider = context.read<VipProvider>();
      if (provider.step == 3 && provider.applicationReference != null) {
        provider.checkPaymentStatusOnce(triggerVerify: true);
      }
    }
  }

  Future<void> _handleBackToHome(VipProvider provider) async {
    _searchController.clear();
    _purposeController.clear();
    setState(() => _cartExpanded = false);
    await provider.resetForNewApplication();
  }

  void _openInstitutionModal(Institution inst) {
    final provider = context.read<VipProvider>();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => InstitutionServicesSheet(
        institution: inst,
        onProceed: () {
          if (provider.selectedServices.isNotEmpty) {
            provider.setStep(2);
          }
        },
      ),
    );
  }

  Future<void> _submitAndPay() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    final provider = context.read<VipProvider>();
    await provider.updateFormFields(
      name: _nameController.text,
      phone: _phoneController.text,
      email: _emailController.text,
      purpose: _purposeController.text,
    );

    final checkoutUrl = await provider.submitAndInitializePayment();
    if (!mounted) return;

    if (checkoutUrl != null && provider.applicationReference != null) {
      await _launchCheckout(checkoutUrl, provider.applicationReference!);
    } else if (provider.submitError != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(provider.submitError!),
          backgroundColor: MesobColors.errorRed,
        ),
      );
    }
  }

  Future<void> _launchCheckout(String checkoutUrl, String reference) async {
    final provider = context.read<VipProvider>();
    final completed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        fullscreenDialog: true,
        builder: (_) => ChapaCheckoutScreen(
          checkoutUrl: checkoutUrl,
          reference: reference,
          language: provider.language,
          onVerifyPayment: provider.checkPaymentSilentlyForCheckout,
        ),
      ),
    );

    if (!mounted) return;
    if (provider.step == 4) {
      return;
    }
    if (completed == true) {
      provider.startPaymentVerification();
    } else if (provider.applicationReference != null) {
      await provider.checkPaymentStatusOnce(triggerVerify: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<VipProvider>();
    final step = provider.step;
    final isDark = provider.isDarkMode;

    return Stack(
      children: [
        Column(
          children: [
            _VipBannerAndStepper(provider: provider),
            Expanded(
              child: switch (step) {
                1 => _buildStep1Services(context, provider, isDark),
                2 => _buildStep2Form(context, provider, isDark),
                3 => _buildStep3Polling(context, provider, isDark),
                _ => _buildStep4Success(context, provider, isDark),
              },
            ),
          ],
        ),

        // Floating / Sticky Selected Services Bar on Step 1
        if (step == 1 && provider.selectedServices.isNotEmpty)
          Positioned(
            left: 14,
            right: 14,
            bottom: 12,
            child: _SelectedServicesBar(
              provider: provider,
              isDark: isDark,
              expanded: _cartExpanded,
              onToggleExpand: () =>
                  setState(() => _cartExpanded = !_cartExpanded),
              onProceed: () => provider.setStep(2),
            ),
          ),
      ],
    );
  }

  Widget _buildStep1Services(
      BuildContext context, VipProvider provider, bool isDark) {
    if (provider.institutionsError != null && provider.institutions.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.cloud_off_rounded,
                  size: 56, color: MesobColors.goldPrimary),
              const SizedBox(height: 12),
              Text(
                provider.tr('loadError'),
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 14.5,
                  color: isDark ? Colors.white70 : MesobColors.slateText,
                ),
              ),
              const SizedBox(height: 16),
              ElevatedButton.icon(
                onPressed: provider.loadInstitutions,
                style: ElevatedButton.styleFrom(
                  backgroundColor: MesobColors.goldPrimary,
                  foregroundColor: MesobColors.darkCardDeep,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 20,
                    vertical: 12,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                icon: const Icon(Icons.refresh_rounded),
                label: Text(
                  provider.tr('tryAgain'),
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),
      );
    }

    final isSearching = provider.searchQuery.trim().isNotEmpty;
    final matchedServices = provider.matchedServices;
    final filteredInstitutions = provider.filteredInstitutions;
    final bottomPad = provider.selectedServices.isNotEmpty ? 130.0 : 24.0;

    return RefreshIndicator(
      color: MesobColors.goldPrimary,
      onRefresh: () async {
        await Future.wait([
          provider.loadInstitutions(),
          provider.loadQueueAvailability(),
        ]);
      },
      child: LayoutBuilder(
        builder: (context, constraints) {
          final crossAxisCount = constraints.maxWidth >= 680 ? 3 : 2;
          return ListView(
            padding: EdgeInsets.fromLTRB(16, 16, 16, bottomPad),
            children: [
              // Royal Blue Pill Search Bar matching VIPTicket.jsx
              Container(
                decoration: BoxDecoration(
                  color: MesobColors.bluePrimary,
                  borderRadius: BorderRadius.circular(999),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x33294491),
                      blurRadius: 12,
                      offset: Offset(0, 4),
                    ),
                  ],
                ),
                child: TextField(
                  controller: _searchController,
                  onChanged: provider.setSearchQuery,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w500,
                  ),
                  decoration: InputDecoration(
                    filled: false,
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    hintText: provider.tr('searchPlaceholder'),
                    hintStyle: TextStyle(
                      color: Colors.white.withValues(alpha: 0.8),
                      fontSize: 14,
                    ),
                    prefixIcon:
                        const Icon(Icons.search_rounded, color: Colors.white),
                    suffixIcon: isSearching
                        ? IconButton(
                            icon: const Icon(Icons.close_rounded,
                                color: Colors.white70),
                            onPressed: () {
                              _searchController.clear();
                              provider.setSearchQuery('');
                            },
                          )
                        : null,
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 20,
                      vertical: 15,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 18),

              // Search results: Matching Services
              if (isSearching && matchedServices.isNotEmpty) ...[
                _SectionBadgeHeader(
                  icon: Icons.bolt_rounded,
                  title: provider.tr('matchingServices'),
                  count: matchedServices.length,
                  badgeColor: MesobColors.goldPrimary,
                  badgeTextColor: MesobColors.darkCardDeep,
                  isDark: isDark,
                ),
                const SizedBox(height: 10),
                ...matchedServices.map((service) {
                  final selected = provider.isServiceSelected(service.id);
                  return _SearchMatchedServiceTile(
                    service: service,
                    language: provider.language,
                    isDark: isDark,
                    selected: selected,
                    selectLabel: provider.tr('selectForVIP'),
                    selectedLabel: provider.tr('selectedForVIP'),
                    freeLabel: provider.tr('free'),
                    currency: provider.tr('currency'),
                    onTap: () => provider.toggleServiceSelection(service),
                  );
                }),
                const SizedBox(height: 16),
              ],

              if (isSearching && filteredInstitutions.isNotEmpty) ...[
                _SectionBadgeHeader(
                  icon: Icons.apartment_rounded,
                  title: provider.tr('matchingInstitutions'),
                  count: filteredInstitutions.length,
                  badgeColor: MesobColors.bluePrimary,
                  badgeTextColor: Colors.white,
                  isDark: isDark,
                ),
                const SizedBox(height: 10),
              ],

              if (provider.isLoadingInstitutions &&
                  provider.institutions.isEmpty) ...[
                ClipRRect(
                  borderRadius: BorderRadius.circular(999),
                  child: const LinearProgressIndicator(
                    minHeight: 3,
                    color: MesobColors.goldPrimary,
                    backgroundColor: Colors.transparent,
                  ),
                ),
                const SizedBox(height: 14),
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: 6,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: crossAxisCount,
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 12,
                    childAspectRatio: 0.90,
                  ),
                  itemBuilder: (context, index) => Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: isDark
                          ? MesobColors.darkSurface
                          : Colors.white,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: isDark
                            ? MesobColors.darkBorder
                            : MesobColors.lightBorder,
                      ),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 64,
                          height: 64,
                          decoration: BoxDecoration(
                            color: isDark
                                ? MesobColors.darkElevated
                                : MesobColors.lightMuted,
                            borderRadius: BorderRadius.circular(16),
                          ),
                        ),
                        const SizedBox(height: 12),
                        Container(
                          height: 12,
                          width: 96,
                          decoration: BoxDecoration(
                            color: isDark
                                ? MesobColors.darkElevated
                                : MesobColors.lightMuted,
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                        const SizedBox(height: 8),
                        Container(
                          height: 10,
                          width: 64,
                          decoration: BoxDecoration(
                            color: isDark
                                ? MesobColors.darkElevated
                                : MesobColors.lightMuted,
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ] else if (isSearching &&
                  matchedServices.isEmpty &&
                  filteredInstitutions.isEmpty)
                Container(
                  padding: const EdgeInsets.all(28),
                  decoration: BoxDecoration(
                    color: isDark ? MesobColors.darkSurface : Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: isDark
                          ? MesobColors.darkBorder
                          : MesobColors.lightBorder,
                    ),
                  ),
                  child: Column(
                    children: [
                      Text(
                        '${provider.tr('noSearchResults')} "${provider.searchQuery}"',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: isDark ? Colors.white : MesobColors.slateText,
                        ),
                      ),
                      const SizedBox(height: 12),
                      ElevatedButton(
                        onPressed: () {
                          _searchController.clear();
                          provider.setSearchQuery('');
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: MesobColors.bluePrimary,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: Text(provider.tr('clearSearch')),
                      ),
                    ],
                  ),
                )
              else
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: filteredInstitutions.length,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: crossAxisCount,
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 12,
                    childAspectRatio: 0.90,
                  ),
                  itemBuilder: (context, index) {
                    final inst = filteredInstitutions[index];
                    return InstitutionCard(
                      institution: inst,
                      index: index,
                      language: provider.language,
                      isDarkMode: isDark,
                      selectedCount: provider.selectedCountForInstitution(inst.id),
                      onTap: () => _openInstitutionModal(inst),
                    );
                  },
                ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildStep2Form(
      BuildContext context, VipProvider provider, bool isDark) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 36),
      children: [
        // Top Navigation Row
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            OutlinedButton.icon(
              onPressed: () => provider.setStep(1),
              style: OutlinedButton.styleFrom(
                foregroundColor: isDark ? Colors.white : MesobColors.slateText,
                side: BorderSide(
                  color: isDark ? MesobColors.darkBorder : MesobColors.lightBorder,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              icon: const Icon(Icons.arrow_back_rounded, size: 18),
              label: Text(
                provider.tr('backToServices'),
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
            Text(
              '${provider.selectedServices.length} ${provider.tr('servicesSelected')}',
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: isDark ? Colors.white60 : MesobColors.slateMuted,
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),

        // Selected Services Review Card
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: isDark ? MesobColors.darkSurface : Colors.white,
            borderRadius: BorderRadius.circular(20),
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
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    provider.tr('selectedServices'),
                    style: TextStyle(
                      fontSize: 15.5,
                      fontWeight: FontWeight.w800,
                      color: isDark ? Colors.white : MesobColors.slateText,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: MesobColors.goldPrimary,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      '${provider.selectedServices.length}',
                      style: const TextStyle(
                        color: MesobColors.darkCardDeep,
                        fontWeight: FontWeight.w900,
                        fontSize: 12,
                      ),
                    ),
                  ),
                  const Spacer(),
                  TextButton(
                    onPressed: provider.toggleServicesMinimized,
                    child: Text(
                      provider.isServicesMinimized
                          ? '${provider.tr('expand')} ▾'
                          : '${provider.tr('minimize')} ▴',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              if (!provider.isServicesMinimized) ...[
                const Divider(height: 16),
                ...provider.selectedServices.map(
                  (service) => Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 10,
                    ),
                    decoration: BoxDecoration(
                      color: isDark
                          ? MesobColors.darkCardDeep.withValues(alpha: 0.7)
                          : MesobColors.lightMuted,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: isDark
                            ? MesobColors.darkBorder
                            : MesobColors.lightBorder,
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 20,
                          height: 20,
                          decoration: BoxDecoration(
                            color: MesobColors.goldPrimary.withValues(alpha: 0.18),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            Icons.check_rounded,
                            size: 13,
                            color: MesobColors.goldPrimary,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                service.localizedTitle(provider.language),
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: isDark
                                      ? Colors.white
                                      : MesobColors.slateText,
                                ),
                              ),
                              if (service
                                  .localizedInstitutionName(provider.language)
                                  .isNotEmpty)
                                Text(
                                  service.localizedInstitutionName(
                                      provider.language),
                                  style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w600,
                                    color: MesobColors.goldPrimary,
                                  ),
                                ),
                            ],
                          ),
                        ),
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          onPressed: () {
                            provider.removeSelectedService(service.id);
                            if (provider.selectedServices.isEmpty) {
                              provider.setStep(1);
                            }
                          },
                          icon: const Icon(
                            Icons.close_rounded,
                            size: 18,
                            color: MesobColors.slateMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: () => provider.setStep(1),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: MesobColors.goldPrimary,
                      side: BorderSide(
                        color: MesobColors.goldPrimary.withValues(alpha: 0.5),
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    icon: const Icon(Icons.add_rounded, size: 18),
                    label: Text(
                      provider.tr('addMoreServices'),
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),

        // Applicant Information Form Card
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
                blurRadius: 14,
                offset: Offset(0, 6),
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
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        color: MesobColors.goldPrimary.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.person_outline_rounded,
                        color: MesobColors.goldPrimary,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            provider.tr('applicantDetails'),
                            style: TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w800,
                              color:
                                  isDark ? Colors.white : MesobColors.slateText,
                            ),
                          ),
                          Text(
                            provider.tr('applicantDetailsDesc'),
                            style: TextStyle(
                              fontSize: 12,
                              color: isDark
                                  ? Colors.white60
                                  : MesobColors.slateMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const Divider(height: 26),

                _FieldLabel(label: provider.tr('citizenName'), required: true, isDark: isDark),
                TextFormField(
                  controller: _nameController,
                  textInputAction: TextInputAction.next,
                  decoration: InputDecoration(
                    hintText: provider.tr('citizenNamePlaceholder'),
                    prefixIcon: const Icon(Icons.badge_outlined, size: 20),
                  ),
                  validator: (val) {
                    if (val == null || val.trim().length < 2) {
                      return 'Full name is required (at least 2 characters)';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),

                _FieldLabel(label: provider.tr('citizenPhone'), required: true, isDark: isDark),
                TextFormField(
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  textInputAction: TextInputAction.next,
                  decoration: InputDecoration(
                    hintText: provider.tr('citizenPhonePlaceholder'),
                    helperText: provider.tr('phoneHelper'),
                    prefixIcon: const Icon(Icons.phone_outlined, size: 20),
                  ),
                  validator: (val) {
                    final cleaned = (val ?? '').trim().replaceAll(RegExp(r'[\s\-()]'), '');
                    if (cleaned.isEmpty) {
                      return 'Phone number is required';
                    }
                    if (!RegExp(r'^(\+251|0)[79]\d{8}$').hasMatch(cleaned)) {
                      return 'Invalid Ethiopian phone (e.g. 0911223344 or +251911223344)';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),

                _FieldLabel(label: provider.tr('citizenEmail'), required: true, isDark: isDark),
                TextFormField(
                  controller: _emailController,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  decoration: InputDecoration(
                    hintText: provider.tr('citizenEmailPlaceholder'),
                    helperText: provider.tr('emailHelper'),
                    prefixIcon: const Icon(Icons.email_outlined, size: 20),
                  ),
                  validator: (val) {
                    final cleaned = (val ?? '').trim();
                    if (cleaned.isEmpty) return 'Email is required';
                    if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(cleaned)) {
                      return 'Invalid email address';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),

                _FieldLabel(label: provider.tr('purpose'), required: false, isDark: isDark),
                TextFormField(
                  controller: _purposeController,
                  maxLines: 3,
                  decoration: InputDecoration(
                    hintText: provider.tr('purposePlaceholder'),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // VIP Priority Pass Summary Card matching VIPTicket.jsx
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            gradient: MesobColors.passSummaryGradient,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(
              color: MesobColors.goldPrimary.withValues(alpha: 0.45),
              width: 1.8,
            ),
            boxShadow: const [
              BoxShadow(
                color: Color(0x30000000),
                blurRadius: 16,
                offset: Offset(0, 6),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    provider.tr('vipPriorityPass'),
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 1.4,
                      color: MesobColors.goldLight,
                    ),
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                    decoration: BoxDecoration(
                      color: MesobColors.emerald.withValues(alpha: 0.18),
                      border: Border.all(
                        color: MesobColors.emerald.withValues(alpha: 0.45),
                      ),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      provider.tr('fastTrackBadge'),
                      style: const TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w900,
                        color: Color(0xFF34D399),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        provider.tr('vipFee').toUpperCase(),
                        style: const TextStyle(
                          fontSize: 10.5,
                          color: Colors.white54,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.baseline,
                        textBaseline: TextBaseline.alphabetic,
                        children: [
                          const Text(
                            '1,000 ',
                            style: TextStyle(
                              fontSize: 30,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                            ),
                          ),
                          Text(
                            provider.tr('currency'),
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w800,
                              color: MesobColors.goldLight,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Text(
                      provider.tr('allServicesCovered'),
                      textAlign: TextAlign.right,
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: Colors.white70,
                        height: 1.35,
                      ),
                    ),
                  ),
                ],
              ),
              const Divider(height: 24, color: Colors.white12),
              _PerkRow(text: provider.tr('priorityQueueAccess')),
              const SizedBox(height: 6),
              _PerkRow(text: provider.tr('dedicatedReception')),
              const SizedBox(height: 6),
              _PerkRow(text: provider.tr('digitalQrPass')),
            ],
          ),
        ),
        const SizedBox(height: 20),

        // Gold Gradient Submit Button
        Container(
          decoration: BoxDecoration(
            gradient: MesobColors.goldButtonGradient,
            borderRadius: BorderRadius.circular(16),
            boxShadow: [
              BoxShadow(
                color: MesobColors.goldPrimary.withValues(alpha: 0.35),
                blurRadius: 16,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: ElevatedButton(
            onPressed: provider.isSubmitting ? null : _submitAndPay,
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.transparent,
              shadowColor: Colors.transparent,
              foregroundColor: MesobColors.darkCardDeep,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            child: provider.isSubmitting
                ? Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2.5,
                          color: MesobColors.darkCardDeep,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Text(
                        provider.tr('processingPayment'),
                        style: const TextStyle(
                          fontWeight: FontWeight.w900,
                          fontSize: 15,
                        ),
                      ),
                    ],
                  )
                : Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        '${provider.tr('submitApplication')} (1,000 ${provider.tr('currency')})',
                        style: const TextStyle(
                          fontWeight: FontWeight.w900,
                          fontSize: 15.5,
                        ),
                      ),
                      const SizedBox(width: 8),
                      const Icon(Icons.arrow_forward_rounded, size: 20),
                    ],
                  ),
          ),
        ),
      ],
    );
  }

  Widget _buildStep3Polling(
      BuildContext context, VipProvider provider, bool isDark) {
    final status = provider.paymentStatus;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Container(
          constraints: const BoxConstraints(maxWidth: 420),
          padding: const EdgeInsets.all(28),
          decoration: BoxDecoration(
            color: isDark ? MesobColors.darkSurface : Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: isDark ? MesobColors.darkBorder : MesobColors.lightBorder,
            ),
            boxShadow: const [
              BoxShadow(
                color: Color(0x28000000),
                blurRadius: 20,
                offset: Offset(0, 8),
              ),
            ],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(
                width: 58,
                height: 58,
                child: CircularProgressIndicator(
                  strokeWidth: 4.5,
                  color: MesobColors.goldPrimary,
                ),
              ),
              const SizedBox(height: 22),
              Text(
                provider.tr('processingPayment'),
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w900,
                  color: isDark ? Colors.white : MesobColors.slateText,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                provider.tr('confirmingPaymentDesc'),
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 13.5,
                  color: isDark ? Colors.white70 : MesobColors.slateMuted,
                ),
              ),
              if (provider.applicationReference != null) ...[
                const SizedBox(height: 14),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  decoration: BoxDecoration(
                    color: isDark
                        ? MesobColors.darkCardDeep
                        : MesobColors.lightMuted,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    provider.applicationReference!,
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontWeight: FontWeight.w800,
                      color: MesobColors.goldPrimary,
                    ),
                  ),
                ),
              ],
              if (provider.isPolling) ...[
                const SizedBox(height: 14),
                Text(
                  'Verification check ${provider.pollingAttempts} / ${VipProvider.maxPollingAttempts}',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 12,
                    color: isDark ? Colors.white54 : MesobColors.slateMuted,
                  ),
                ),
              ],
              if (provider.verificationError != null) ...[
                const SizedBox(height: 10),
                Text(
                  provider.verificationError!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 12,
                    color: MesobColors.warningAmber,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: provider.isCheckingPayment
                      ? null
                      : () => provider.checkPaymentStatusOnce(triggerVerify: true),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: MesobColors.bluePrimary,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 13),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  icon: provider.isCheckingPayment
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Icon(Icons.sync_rounded, size: 18),
                  label: Text(
                    provider.tr('verifyNow'),
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                ),
              ),
              if (status?.canRetry == true || !provider.isPolling) ...[
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () async {
                      final url = await provider.retryPaymentCheckout();
                      if (url != null &&
                          mounted &&
                          provider.applicationReference != null) {
                        await _launchCheckout(
                            url, provider.applicationReference!);
                      }
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: MesobColors.goldPrimary,
                      foregroundColor: MesobColors.darkCardDeep,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: Text(
                      provider.tr('retryPayment'),
                      style: const TextStyle(fontWeight: FontWeight.w900),
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 8),
              TextButton(
                onPressed: () {
                  provider.stopPolling();
                  provider.setStep(2);
                },
                child: Text(provider.tr('back')),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStep4Success(
      BuildContext context, VipProvider provider, bool isDark) {
    final pass = provider.paymentStatus;
    if (pass == null) {
      return _buildStep3Polling(context, provider, isDark);
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 40),
      children: [
        Center(
          child: Container(
            width: 54,
            height: 54,
            decoration: const BoxDecoration(
              gradient: MesobColors.goldButtonGradient,
              shape: BoxShape.circle,
              boxShadow: [
                BoxShadow(
                  color: Color(0x45CB9D2A),
                  blurRadius: 16,
                  offset: Offset(0, 4),
                ),
              ],
            ),
            child: const Icon(
              Icons.check_rounded,
              size: 30,
              color: MesobColors.darkCardDeep,
            ),
          ),
        ),
        const SizedBox(height: 10),
        Text(
          provider.tr('paymentSuccess'),
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.w900,
            color: isDark ? Colors.white : MesobColors.slateText,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          provider.tr('ticketIssued'),
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 13.5,
            color: isDark ? Colors.white60 : MesobColors.slateMuted,
          ),
        ),
        const SizedBox(height: 16),

        VipTicketPassCard(
          pass: pass,
          language: provider.language,
          isDarkMode: isDark,
          fallbackCitizenName: provider.citizenName,
          fallbackServices: provider.finalTicketServices,
        ),
        const SizedBox(height: 22),

        Center(
          child: Container(
            constraints: const BoxConstraints(maxWidth: 370),
            width: double.infinity,
            decoration: BoxDecoration(
              gradient: MesobColors.goldButtonGradient,
              borderRadius: BorderRadius.circular(14),
            ),
            child: ElevatedButton.icon(
              onPressed: () => _handleBackToHome(provider),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.transparent,
                shadowColor: Colors.transparent,
                foregroundColor: MesobColors.darkCardDeep,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              icon: const Icon(Icons.home_rounded),
              label: Text(
                provider.tr('done'),
                style: const TextStyle(
                  fontWeight: FontWeight.w900,
                  fontSize: 15,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _VipBannerAndStepper extends StatelessWidget {
  const _VipBannerAndStepper({required this.provider});
  final VipProvider provider;

  @override
  Widget build(BuildContext context) {
    final step = provider.step;
    final avail = provider.queueAvailability;
    final headerTitle = switch (step) {
      1 => provider.tr('title'),
      2 => provider.tr('applicationForm'),
      3 => provider.tr('processingPayment'),
      _ => provider.tr('paymentSuccess'),
    };
    final headerSubtitle = switch (step) {
      1 => provider.tr('selectServices'),
      2 => provider.tr('formSubtitle'),
      3 => provider.tr('confirmingPaymentDesc'),
      _ => provider.tr('ticketIssued'),
    };

    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        gradient: MesobColors.vipBannerGradient,
        boxShadow: [
          BoxShadow(
            color: Color(0x28000000),
            blurRadius: 10,
            offset: Offset(0, 4),
          ),
        ],
      ),
      child: Stack(
        children: [
          // Subtle watermark circle logo matching VIPPublicDashboard aesthetic
          Positioned(
            right: -24,
            top: -18,
            child: Opacity(
              opacity: 0.09,
              child: Image.asset(
                'assets/images/hawassa_mesob_circle_logo.png',
                width: 150,
                height: 150,
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        headerTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 20,
                          fontWeight: FontWeight.w900,
                          letterSpacing: -0.2,
                        ),
                      ),
                    ),
                    if (avail != null) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.25),
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(
                            color: Colors.white.withValues(alpha: 0.22),
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 7,
                              height: 7,
                              decoration: BoxDecoration(
                                color: avail.acceptingCustomers
                                    ? const Color(0xFF34D399)
                                    : MesobColors.errorRed,
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 5),
                            Text(
                              '${avail.placesRemaining} ${provider.tr('placesRemaining')}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  headerSubtitle,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.86),
                    fontSize: 12.5,
                  ),
                ),
                const SizedBox(height: 12),

                // Stepper Navigation matching VIPTicket.jsx
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _StepPill(
                        number: 1,
                        label: provider.tr('step1Label'),
                        isActive: step == 1,
                        isCompleted: step > 1,
                        enabled: step != 4,
                        badgeCount: provider.selectedServices.length,
                        onTap: step == 4 ? null : () => provider.setStep(1),
                      ),
                      const Padding(
                        padding: EdgeInsets.symmetric(horizontal: 6),
                        child: Text('›',
                            style: TextStyle(color: Colors.white54, fontSize: 16)),
                      ),
                      _StepPill(
                        number: 2,
                        label: provider.tr('step2Label'),
                        isActive: step == 2,
                        isCompleted: step > 2,
                        enabled: step != 4 && provider.selectedServices.isNotEmpty,
                        onTap: step == 4 ? null : () => provider.setStep(2),
                      ),
                      const Padding(
                        padding: EdgeInsets.symmetric(horizontal: 6),
                        child: Text('›',
                            style: TextStyle(color: Colors.white54, fontSize: 16)),
                      ),
                      _StepPill(
                        number: 3,
                        label: provider.tr('step3Label'),
                        isActive: step >= 3,
                        isCompleted: step == 4,
                        enabled: step >= 3,
                        onTap: null,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _StepPill extends StatelessWidget {
  const _StepPill({
    required this.number,
    required this.label,
    required this.isActive,
    required this.isCompleted,
    this.enabled = true,
    this.badgeCount = 0,
    this.onTap,
  });

  final int number;
  final String label;
  final bool isActive;
  final bool isCompleted;
  final bool enabled;
  final int badgeCount;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: enabled ? 1.0 : 0.45,
      child: InkWell(
        onTap: enabled ? onTap : null,
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          decoration: BoxDecoration(
            color: isActive ? Colors.white : Colors.white.withValues(alpha: 0.14),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 19,
                height: 19,
                decoration: BoxDecoration(
                  color: isCompleted
                      ? MesobColors.emerald
                      : (isActive
                          ? MesobColors.goldPrimary
                          : Colors.white.withValues(alpha: 0.3)),
                  shape: BoxShape.circle,
                ),
                child: Center(
                  child: Text(
                    isCompleted ? '✓' : '$number',
                    style: TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w900,
                      color: isCompleted
                          ? Colors.white
                          : (isActive ? MesobColors.darkCardDeep : Colors.white),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: isActive ? FontWeight.w800 : FontWeight.w600,
                  color: isActive ? MesobColors.darkCardDeep : Colors.white,
                ),
              ),
              if (badgeCount > 0) ...[
                const SizedBox(width: 5),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                  decoration: BoxDecoration(
                    color: MesobColors.goldPrimary,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    '$badgeCount',
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w900,
                      color: MesobColors.darkCardDeep,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _SelectedServicesBar extends StatelessWidget {
  const _SelectedServicesBar({
    required this.provider,
    required this.isDark,
    required this.expanded,
    required this.onToggleExpand,
    required this.onProceed,
  });

  final VipProvider provider;
  final bool isDark;
  final bool expanded;
  final VoidCallback onToggleExpand;
  final VoidCallback onProceed;

  @override
  Widget build(BuildContext context) {
    return Material(
      elevation: 14,
      shadowColor: Colors.black.withValues(alpha: 0.45),
      borderRadius: BorderRadius.circular(20),
      color: isDark ? MesobColors.darkSurface : Colors.white,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: MesobColors.goldPrimary.withValues(alpha: 0.75),
            width: 1.8,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            InkWell(
              onTap: onToggleExpand,
              child: Row(
                children: [
                  Text(
                    provider.tr('selectedServices'),
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 13.5,
                      color: isDark ? Colors.white : MesobColors.slateText,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: MesobColors.goldPrimary,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      '${provider.selectedServices.length}',
                      style: const TextStyle(
                        color: MesobColors.darkCardDeep,
                        fontWeight: FontWeight.w900,
                        fontSize: 11.5,
                      ),
                    ),
                  ),
                  const Spacer(),
                  Text(
                    '1,000 ${provider.tr('currency')}',
                    style: const TextStyle(
                      fontWeight: FontWeight.w900,
                      fontSize: 13,
                      color: MesobColors.goldPrimary,
                    ),
                  ),
                  const SizedBox(width: 4),
                  Icon(
                    expanded
                        ? Icons.keyboard_arrow_down_rounded
                        : Icons.keyboard_arrow_up_rounded,
                    color: MesobColors.goldPrimary,
                  ),
                ],
              ),
            ),
            if (expanded) ...[
              const Divider(height: 14),
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 150),
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: provider.selectedServices.length,
                  itemBuilder: (context, index) {
                    final service = provider.selectedServices[index];
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 5),
                      child: Row(
                        children: [
                          const Text(
                            '✓ ',
                            style: TextStyle(
                              color: MesobColors.goldPrimary,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          Expanded(
                            child: Text(
                              service.localizedTitle(provider.language),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w600,
                                color: isDark
                                    ? Colors.white.withValues(alpha: 0.88)
                                    : MesobColors.slateText,
                              ),
                            ),
                          ),
                          InkWell(
                            onTap: () =>
                                provider.removeSelectedService(service.id),
                            child: const Padding(
                              padding: EdgeInsets.all(4),
                              child: Icon(
                                Icons.close_rounded,
                                size: 15,
                                color: MesobColors.slateMuted,
                              ),
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              decoration: BoxDecoration(
                gradient: MesobColors.goldButtonGradient,
                borderRadius: BorderRadius.circular(13),
              ),
              child: ElevatedButton.icon(
                onPressed: onProceed,
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  shadowColor: Colors.transparent,
                  foregroundColor: MesobColors.darkCardDeep,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(13),
                  ),
                ),
                icon: const Icon(Icons.arrow_forward_rounded, size: 18),
                label: Text(
                  provider.tr('proceedToForm'),
                  style: const TextStyle(
                    fontWeight: FontWeight.w900,
                    fontSize: 14,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionBadgeHeader extends StatelessWidget {
  const _SectionBadgeHeader({
    required this.icon,
    required this.title,
    required this.count,
    required this.badgeColor,
    required this.badgeTextColor,
    required this.isDark,
  });

  final IconData icon;
  final String title;
  final int count;
  final Color badgeColor;
  final Color badgeTextColor;
  final bool isDark;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 20, color: MesobColors.goldPrimary),
        const SizedBox(width: 6),
        Text(
          title,
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w800,
            color: isDark ? Colors.white : MesobColors.slateText,
          ),
        ),
        const SizedBox(width: 8),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
          decoration: BoxDecoration(
            color: badgeColor,
            borderRadius: BorderRadius.circular(999),
          ),
          child: Text(
            '$count',
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w900,
              color: badgeTextColor,
            ),
          ),
        ),
      ],
    );
  }
}

class _SearchMatchedServiceTile extends StatelessWidget {
  const _SearchMatchedServiceTile({
    required this.service,
    required this.language,
    required this.isDark,
    required this.selected,
    required this.selectLabel,
    required this.selectedLabel,
    required this.freeLabel,
    required this.currency,
    required this.onTap,
  });

  final ServiceItem service;
  final AppLanguage language;
  final bool isDark;
  final bool selected;
  final String selectLabel;
  final String selectedLabel;
  final String freeLabel;
  final String currency;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: selected
            ? MesobColors.goldPrimary.withValues(alpha: isDark ? 0.16 : 0.10)
            : (isDark ? MesobColors.darkSurface : Colors.white),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: selected
              ? MesobColors.goldPrimary
              : (isDark ? MesobColors.darkBorder : MesobColors.lightBorder),
          width: selected ? 2 : 1,
        ),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 9,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: isDark
                            ? Colors.white.withValues(alpha: 0.10)
                            : MesobColors.bluePrimary.withValues(alpha: 0.10),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        service.localizedInstitutionName(language),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: isDark ? Colors.white : MesobColors.bluePrimary,
                        ),
                      ),
                    ),
                  ),
                  if (service.processingDays != null) ...[
                    const SizedBox(width: 8),
                    Text(
                      '${service.processingDays}d',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: isDark ? Colors.white54 : MesobColors.slateMuted,
                      ),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 8),
              Text(
                service.localizedTitle(language),
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: isDark ? Colors.white : MesobColors.slateText,
                ),
              ),
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    service.estimatedFee == null
                        ? ''
                        : service.estimatedFee == 0
                            ? freeLabel
                            : '${service.estimatedFee} $currency',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: isDark ? Colors.white70 : MesobColors.slateMuted,
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: selected
                          ? MesobColors.goldPrimary
                          : (isDark
                              ? MesobColors.darkElevated
                              : MesobColors.lightMuted),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      selected ? '✓ $selectedLabel' : '+ $selectLabel',
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        color: selected
                            ? MesobColors.darkCardDeep
                            : (isDark ? Colors.white : MesobColors.slateText),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FieldLabel extends StatelessWidget {
  const _FieldLabel({
    required this.label,
    required this.required,
    required this.isDark,
  });
  final String label;
  final bool required;
  final bool isDark;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 13.5,
              fontWeight: FontWeight.w700,
              color: isDark ? Colors.white : MesobColors.slateText,
            ),
          ),
          if (required)
            const Text(
              ' *',
              style: TextStyle(
                color: MesobColors.errorRed,
                fontWeight: FontWeight.w900,
              ),
            ),
        ],
      ),
    );
  }
}

class _PerkRow extends StatelessWidget {
  const _PerkRow({required this.text});
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Text(
          '✓ ',
          style: TextStyle(
            color: MesobColors.goldPrimary,
            fontWeight: FontWeight.w900,
          ),
        ),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(
              fontSize: 12,
              color: Colors.white70,
            ),
          ),
        ),
      ],
    );
  }
}
