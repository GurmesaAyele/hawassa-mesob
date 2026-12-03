import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config/api_config.dart';
import '../l10n/app_strings.dart';
import '../models/vip_models.dart';
import '../services/vip_api_service.dart';

class VipProvider extends ChangeNotifier {
  VipProvider({VipApiService? apiService}) : _api = apiService ?? VipApiService();

  final VipApiService _api;

  // Storage keys
  static const _keyLanguage = 'vip_mobile_language';
  static const _keyDarkMode = 'vip_mobile_dark_mode';
  static const _keySelectedServices = 'vip_selected_services';
  static const _keySelectedServicesDate = 'vip_selected_services_date';
  static const _keyCitizenName = 'vip_citizen_name';
  static const _keyCitizenPhone = 'vip_citizen_phone';
  static const _keyCitizenEmail = 'vip_citizen_email';
  static const _keyPurpose = 'vip_citizen_purpose';
  static const _keyActiveRef = 'vip_application_reference';
  static const _keyActiveMerchantRef = 'vip_merchant_reference';
  static const _keySavedPasses = 'vip_saved_passes';
  static const _keyCachedInstitutions = 'vip_cached_institutions';
  static const _keyCachedQueueAvailability = 'vip_cached_queue_availability';

  // Preferences & Navigation
  AppLanguage _language = AppLanguage.english;
  bool _isDarkMode = true; // Default dark mode matching web Navbar.jsx
  int _activeTabIndex = 0; // 0: Book VIP, 1: My Passes & Track, 2: Live Queue
  int _step = 1; // 1: Services, 2: Form, 3: Payment Verification, 4: Pass Ready

  // Institutions & Services
  List<Institution> _institutions = [];
  bool _isLoadingInstitutions = false;
  String? _institutionsError;
  String _searchQuery = '';
  List<ServiceItem> _selectedServices = [];
  bool _isServicesMinimized = false;

  // Form State
  String _citizenName = '';
  String _citizenPhone = '';
  String _citizenEmail = '';
  String _purpose = '';
  bool _isSubmitting = false;
  String? _submitError;

  // Payment & Application State
  String? _applicationReference;
  String? _merchantReference;
  String? _checkoutUrl;
  VipPaymentStatus? _paymentStatus;
  bool _isPolling = false;
  bool _isCheckingPayment = false;
  String? _verificationError;
  int _pollingAttempts = 0;
  static const int maxPollingAttempts = 30;
  Timer? _pollingTimer;

  // Live Queue & Saved Passes
  QueueAvailability? _queueAvailability;
  List<DashboardCounter> _dashboardCounters = [];
  bool _isLoadingDashboard = false;
  String? _dashboardError;
  List<VipPaymentStatus> _savedPasses = [];

  // Tracking state
  bool _isTracking = false;
  String? _trackError;
  VipPaymentStatus? _trackedTicket;

  // Getters
  AppLanguage get language => _language;
  bool get isDarkMode => _isDarkMode;
  int get activeTabIndex => _activeTabIndex;
  int get step => _step;
  List<Institution> get institutions => _institutions;
  bool get isLoadingInstitutions => _isLoadingInstitutions;
  String? get institutionsError => _institutionsError;
  String get searchQuery => _searchQuery;
  List<ServiceItem> get selectedServices => List.unmodifiable(_selectedServices);
  bool get isServicesMinimized => _isServicesMinimized;
  String get citizenName => _citizenName;
  String get citizenPhone => _citizenPhone;
  String get citizenEmail => _citizenEmail;
  String get purpose => _purpose;
  bool get isSubmitting => _isSubmitting;
  String? get submitError => _submitError;
  String? get applicationReference => _applicationReference;
  String? get merchantReference => _merchantReference;
  String? get checkoutUrl => _checkoutUrl;
  VipPaymentStatus? get paymentStatus => _paymentStatus;
  bool get isPolling => _isPolling;
  bool get isCheckingPayment => _isCheckingPayment;
  String? get verificationError => _verificationError;
  int get pollingAttempts => _pollingAttempts;
  QueueAvailability? get queueAvailability => _queueAvailability;
  List<DashboardCounter> get dashboardCounters => _dashboardCounters;
  bool get isLoadingDashboard => _isLoadingDashboard;
  String? get dashboardError => _dashboardError;
  List<VipPaymentStatus> get savedPasses => List.unmodifiable(_savedPasses);
  bool get isTracking => _isTracking;
  String? get trackError => _trackError;
  VipPaymentStatus? get trackedTicket => _trackedTicket;

  String tr(String key) => AppStrings.get(_language, key);

  List<Institution> get filteredInstitutions {
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return _institutions;
    return _institutions.where((inst) {
      final name = inst.localizedName(_language).toLowerCase();
      final desc = inst.localizedDescription(_language).toLowerCase();
      final code = inst.code.toLowerCase();
      return name.contains(q) || desc.contains(q) || code.contains(q);
    }).toList();
  }

  List<ServiceItem> get matchedServices {
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return const [];
    final results = <ServiceItem>[];
    for (final inst in _institutions) {
      final instName = inst.localizedName(_language).toLowerCase();
      for (final srv in inst.services) {
        final title = srv.localizedTitle(_language).toLowerCase();
        final desc = srv.localizedDescription(_language).toLowerCase();
        if (title.contains(q) || desc.contains(q) || instName.contains(q)) {
          results.add(srv.withInstitution(inst));
        }
      }
    }
    return results;
  }

  List<ServiceItem> get finalTicketServices {
    final list = <ServiceItem>[];
    final seen = <String>{};
    void add(ServiceItem s) {
      final key = s.id.isNotEmpty ? s.id : s.localizedTitle(_language);
      if (key.isNotEmpty && seen.add(key)) {
        list.add(s);
      }
    }

    if (_paymentStatus != null) {
      for (final s in _paymentStatus!.services) {
        add(s);
      }
    }
    for (final s in _selectedServices) {
      add(s);
    }
    return list;
  }

  String _todayKey() {
    final now = DateTime.now();
    final m = now.month.toString().padLeft(2, '0');
    final d = now.day.toString().padLeft(2, '0');
    return '${now.year}-$m-$d';
  }

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    hydrateFromPrefs(prefs);
    notifyListeners();
    await refreshInBackground();
  }

  /// Synchronously hydrates cached state from pre-loaded SharedPreferences so
  /// the very first frame renders immediately with zero loading delay.
  void hydrateFromPrefs(SharedPreferences prefs) {
    _language = AppLanguage.fromStorage(prefs.getString(_keyLanguage));
    _isDarkMode = prefs.getBool(_keyDarkMode) ?? true;
    _citizenName = prefs.getString(_keyCitizenName) ?? '';
    _citizenPhone = prefs.getString(_keyCitizenPhone) ?? '';
    _citizenEmail = prefs.getString(_keyCitizenEmail) ?? '';
    _purpose = prefs.getString(_keyPurpose) ?? '';
    _applicationReference = prefs.getString(_keyActiveRef);
    _merchantReference = prefs.getString(_keyActiveMerchantRef);

    // Restore selected services ONLY if saved today (never carry stale cart across days)
    final savedDate = prefs.getString(_keySelectedServicesDate);
    final rawServices = prefs.getString(_keySelectedServices);
    if (savedDate == _todayKey() &&
        rawServices != null &&
        rawServices.isNotEmpty) {
      try {
        final list = jsonDecode(rawServices) as List<dynamic>;
        _selectedServices = list
            .whereType<Map<String, dynamic>>()
            .map(ServiceItem.fromJson)
            .toList();
      } catch (_) {}
    } else if (rawServices != null || savedDate != null) {
      unawaited(prefs.remove(_keySelectedServices));
      unawaited(prefs.remove(_keySelectedServicesDate));
    }

    // Restore cached institutions & queue availability immediately so app opens fast
    final rawCachedInst = prefs.getString(_keyCachedInstitutions);
    if (rawCachedInst != null && rawCachedInst.isNotEmpty) {
      try {
        final list = jsonDecode(rawCachedInst) as List<dynamic>;
        _institutions = list
            .whereType<Map<String, dynamic>>()
            .map(Institution.fromJson)
            .toList();
      } catch (_) {}
    }

    final rawCachedQueue = prefs.getString(_keyCachedQueueAvailability);
    if (rawCachedQueue != null && rawCachedQueue.isNotEmpty) {
      try {
        final map = jsonDecode(rawCachedQueue) as Map<String, dynamic>;
        _queueAvailability = QueueAvailability.fromJson(map);
      } catch (_) {}
    }

    // Restore saved passes wallet
    final rawPasses = prefs.getString(_keySavedPasses);
    if (rawPasses != null && rawPasses.isNotEmpty) {
      try {
        final list = jsonDecode(rawPasses) as List<dynamic>;
        _savedPasses = list
            .whereType<Map<String, dynamic>>()
            .map(VipPaymentStatus.fromJson)
            .toList();
      } catch (_) {}
    }
  }

  Future<void> refreshInBackground() async {
    // Refresh catalog and queue availability in the background without blocking UI
    unawaited(loadInstitutions(silentIfCached: _institutions.isNotEmpty));
    unawaited(loadQueueAvailability());

    // Resume verification silently if an active reference existed
    if (_applicationReference != null && _applicationReference!.isNotEmpty) {
      unawaited(_resumePendingVerification(_applicationReference!));
    }
  }

  Future<void> _resumePendingVerification(String ref) async {
    try {
      final status = await _api.checkPaymentStatus(ref);
      if (status.isConfirmed) {
        await _savePassToWallet(status);
        await _clearDraftBookingState(prefsOnly: false);
        notifyListeners();
      }
    } catch (_) {}
  }

  void setTabIndex(int index) {
    _activeTabIndex = index;
    if (index == 2) {
      loadLiveDashboard();
    }
    notifyListeners();
  }

  Future<void> setLanguage(AppLanguage lang) async {
    if (_language == lang) return;
    _language = lang;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyLanguage, lang.storageName);
    notifyListeners();
    loadInstitutions();
    if (_activeTabIndex == 2) {
      loadLiveDashboard();
    }
  }

  Future<void> toggleDarkMode() async {
    _isDarkMode = !_isDarkMode;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_keyDarkMode, _isDarkMode);
    notifyListeners();
  }

  void setSearchQuery(String query) {
    _searchQuery = query;
    notifyListeners();
  }

  void setStep(int targetStep) {
    if (_step == 4 && targetStep < 4) return;
    if (targetStep == 2 && _selectedServices.isEmpty) return;
    _step = targetStep.clamp(1, 4);
    notifyListeners();
  }

  void toggleServicesMinimized() {
    _isServicesMinimized = !_isServicesMinimized;
    notifyListeners();
  }

  bool isServiceSelected(String serviceId) =>
      _selectedServices.any((s) => s.id == serviceId);

  int selectedCountForInstitution(String institutionId) =>
      _selectedServices.where((s) => s.institutionId == institutionId).length;

  Future<void> toggleServiceSelection(ServiceItem service, [Institution? inst]) async {
    final index = _selectedServices.indexWhere((s) => s.id == service.id);
    if (index >= 0) {
      _selectedServices.removeAt(index);
    } else {
      final enriched = inst != null ? service.withInstitution(inst) : service;
      _selectedServices.add(enriched);
    }
    notifyListeners();
    await _persistSelectedServices();
  }

  Future<void> removeSelectedService(String serviceId) async {
    _selectedServices.removeWhere((s) => s.id == serviceId);
    notifyListeners();
    await _persistSelectedServices();
  }

  Future<void> _persistSelectedServices() async {
    final prefs = await SharedPreferences.getInstance();
    if (_selectedServices.isEmpty) {
      await prefs.remove(_keySelectedServices);
      await prefs.remove(_keySelectedServicesDate);
    } else {
      await prefs.setString(
        _keySelectedServices,
        jsonEncode(_selectedServices.map((s) => s.toJson()).toList()),
      );
      await prefs.setString(_keySelectedServicesDate, _todayKey());
    }
  }

  Future<void> updateFormFields({
    String? name,
    String? phone,
    String? email,
    String? purpose,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    if (name != null) {
      _citizenName = name;
      await prefs.setString(_keyCitizenName, name);
    }
    if (phone != null) {
      _citizenPhone = phone;
      await prefs.setString(_keyCitizenPhone, phone);
    }
    if (email != null) {
      _citizenEmail = email;
      await prefs.setString(_keyCitizenEmail, email);
    }
    if (purpose != null) {
      _purpose = purpose;
      await prefs.setString(_keyPurpose, purpose);
    }
    _submitError = null;
    notifyListeners();
  }

  Future<void> loadInstitutions({bool silentIfCached = false}) async {
    if (!silentIfCached || _institutions.isEmpty) {
      _isLoadingInstitutions = true;
      _institutionsError = null;
      notifyListeners();
    }

    try {
      final fetched = await _api.fetchInstitutions(_language);
      _institutions = fetched;
      _institutionsError = null;
      try {
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString(
          _keyCachedInstitutions,
          jsonEncode(fetched.map((i) => i.toJson()).toList()),
        );
      } catch (_) {}
    } catch (e) {
      if (_institutions.isEmpty) {
        _institutionsError = e.toString();
      }
    } finally {
      _isLoadingInstitutions = false;
      notifyListeners();
    }
  }

  Future<void> loadQueueAvailability() async {
    try {
      final avail = await _api.fetchQueueAvailability();
      _queueAvailability = avail;
      notifyListeners();
      try {
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString(
          _keyCachedQueueAvailability,
          jsonEncode(avail.toJson()),
        );
      } catch (_) {}
    } catch (_) {}
  }

  Future<void> loadLiveDashboard() async {
    _isLoadingDashboard = true;
    _dashboardError = null;
    notifyListeners();

    try {
      final res = await _api.fetchLiveDashboard(_language);
      _dashboardCounters = res.counters;
      _queueAvailability = res.availability;
    } catch (e) {
      _dashboardError = e.toString();
    } finally {
      _isLoadingDashboard = false;
      notifyListeners();
    }
  }

  /// Submits the VIP application and initializes Chapa checkout.
  /// Returns checkoutUrl if web checkout should be opened, or null if already confirmed (step 4).
  Future<String?> submitAndInitializePayment() async {
    if (_selectedServices.isEmpty) {
      _submitError = tr('noServicesSelected');
      notifyListeners();
      return null;
    }

    _isSubmitting = true;
    _submitError = null;
    notifyListeners();

    try {
      final serviceIds = _selectedServices.map((s) => s.id).toList();
      final allNames = _selectedServices
          .map((s) => s.localizedTitle(_language))
          .join(', ');
      final effectivePurpose = _purpose.trim().isNotEmpty
          ? _purpose.trim()
          : 'VIP Service Request: $allNames';

      final appResult = await _api.submitVipApplication(
        citizenName: _citizenName,
        citizenPhone: _citizenPhone,
        citizenEmail: _citizenEmail,
        serviceIds: serviceIds,
        purpose: effectivePurpose,
      );

      _applicationReference = appResult.reference;
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyActiveRef, appResult.reference);

      try {
        final paymentInit = await _api.initializePayment(
          reference: appResult.reference,
          email: _citizenEmail,
        );
        _merchantReference = paymentInit.merchantReference;
        if (_merchantReference != null && _merchantReference!.isNotEmpty) {
          await prefs.setString(_keyActiveMerchantRef, _merchantReference!);
        }
        _checkoutUrl = paymentInit.checkoutUrl;
        return _checkoutUrl;
      } on ApiException catch (e) {
        if (e.statusCode == 409) {
          // Already paid/confirmed: verify and go to Step 4
          final confirmed = await checkPaymentStatusOnce(triggerVerify: true);
          if (!confirmed && _step != 4) {
            _submitError = e.message;
          }
          return null;
        }
        rethrow;
      }
    } catch (e) {
      _submitError = e.toString();
      return null;
    } finally {
      _isSubmitting = false;
      notifyListeners();
    }
  }

  Future<String?> retryPaymentCheckout() async {
    if (_applicationReference == null || _applicationReference!.isEmpty) return null;
    _isSubmitting = true;
    _submitError = null;
    notifyListeners();

    try {
      final paymentInit = await _api.initializePayment(
        reference: _applicationReference!,
        email: _citizenEmail,
      );
      _merchantReference = paymentInit.merchantReference;
      if (_merchantReference != null && _merchantReference!.isNotEmpty) {
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString(_keyActiveMerchantRef, _merchantReference!);
      }
      _checkoutUrl = paymentInit.checkoutUrl;
      return _checkoutUrl;
    } on ApiException catch (e) {
      if (e.statusCode == 409) {
        await checkPaymentStatusOnce(triggerVerify: true);
        return null;
      }
      _submitError = e.toString();
      return null;
    } catch (e) {
      _submitError = e.toString();
      return null;
    } finally {
      _isSubmitting = false;
      notifyListeners();
    }
  }

  void startPaymentVerification() {
    _step = 3;
    _pollingAttempts = 0;
    _verificationError = null;
    _isPolling = true;
    notifyListeners();

    _pollingTimer?.cancel();
    unawaited(checkPaymentStatusOnce(triggerVerify: true));
  }

  void stopPolling() {
    _pollingTimer?.cancel();
    _pollingTimer = null;
    _isPolling = false;
    notifyListeners();
  }

  void _scheduleNextPoll() {
    _pollingTimer?.cancel();
    if (!_isPolling || _step == 4 || _pollingAttempts >= maxPollingAttempts) {
      _isPolling = false;
      return;
    }
    _pollingTimer = Timer(const Duration(seconds: 3), () {
      if (!_isPolling || _step == 4) return;
      final shouldTriggerVerify = _pollingAttempts % 3 == 0;
      unawaited(checkPaymentStatusOnce(triggerVerify: shouldTriggerVerify));
    });
  }

  /// Checks payment status silently while checkout WebView is still open.
  /// Returns true if payment is confirmed and Step 4 is ready.
  Future<bool> checkPaymentSilentlyForCheckout() async {
    final ref = _applicationReference;
    if (ref == null || ref.isEmpty || _isCheckingPayment) return false;

    _isCheckingPayment = true;
    try {
      VipPaymentStatus? confirmed;
      final verifyTarget =
          (_merchantReference != null && _merchantReference!.isNotEmpty)
              ? _merchantReference!
              : ref;
      try {
        final verified = await _api.verifyPayment(verifyTarget);
        if (verified != null && verified.isConfirmed) {
          confirmed = verified;
        }
      } catch (_) {}

      if (confirmed == null) {
        final status = await _api.checkPaymentStatus(ref);
        if (status.isConfirmed) {
          confirmed = status;
        }
      }

      if (confirmed != null) {
        await _handleConfirmedPayment(confirmed, ref);
        notifyListeners();
        return true;
      }
      return false;
    } catch (_) {
      return false;
    } finally {
      _isCheckingPayment = false;
    }
  }

  Future<bool> checkPaymentStatusOnce({bool triggerVerify = false}) async {
    final ref = _applicationReference;
    if (ref == null || ref.isEmpty) return false;
    if (_isCheckingPayment) return false;

    _isCheckingPayment = true;
    _pollingAttempts++;
    _verificationError = null;
    notifyListeners();

    try {
      if (triggerVerify) {
        final verifyTarget =
            (_merchantReference != null && _merchantReference!.isNotEmpty)
                ? _merchantReference!
                : ref;
        try {
          var verified = await _api.verifyPayment(verifyTarget);
          if (verified == null && verifyTarget != ref) {
            verified = await _api.verifyPayment(ref);
          }
          if (verified != null && verified.isConfirmed) {
            var resolved = verified;
            // If verify returned confirmed without services, keep selected services or hydrate once
            if (resolved.services.isEmpty && _selectedServices.isEmpty) {
              try {
                final hydrated = await _api.checkPaymentStatus(ref);
                if (hydrated.isConfirmed) {
                  resolved = hydrated;
                }
              } catch (_) {}
            }
            await _handleConfirmedPayment(resolved, ref);
            return true;
          }
        } catch (_) {}
      }

      final status = await _api.checkPaymentStatus(ref);
      _paymentStatus = status;

      if (status.isConfirmed) {
        await _handleConfirmedPayment(status, ref);
        return true;
      } else if (status.canRetry) {
        _verificationError = status.errorMessage;
        stopPolling();
      }
      return false;
    } catch (e) {
      _verificationError = e.toString();
      return false;
    } finally {
      _isCheckingPayment = false;
      if (_isPolling && _step != 4 && _pollingAttempts < maxPollingAttempts) {
        _scheduleNextPoll();
      } else if (_pollingAttempts >= maxPollingAttempts) {
        _isPolling = false;
      }
      notifyListeners();
    }
  }

  Future<void> _handleConfirmedPayment(
    VipPaymentStatus status,
    String ref,
  ) async {
    stopPolling();
    final capturedServices = status.services.isNotEmpty
        ? status.services
        : List<ServiceItem>.from(_selectedServices);

    final enriched = VipPaymentStatus(
      applicationReference: status.applicationReference.isNotEmpty
          ? status.applicationReference
          : ref,
      merchantReference: status.merchantReference ?? _merchantReference,
      paymentStatus:
          status.paymentStatus == 'PENDING' ? 'SUCCESS' : status.paymentStatus,
      ticketStatus:
          status.ticketStatus == 'PENDING' ? 'CONFIRMED' : status.ticketStatus,
      amount: status.amount,
      currency: status.currency,
      paymentMethod: status.paymentMethod ?? 'Chapa',
      checkoutUrl: status.checkoutUrl,
      qrCodeUrl: status.qrCodeUrl,
      citizenName: (status.citizenName != null && status.citizenName!.isNotEmpty)
          ? status.citizenName
          : _citizenName,
      citizenPhone: status.citizenPhone ?? _citizenPhone,
      email: status.email ?? _citizenEmail,
      isConfirmed: true,
      isVerified: true,
      isPending: false,
      canRetry: false,
      services: capturedServices,
      queueDisplay: status.queueDisplay,
      queueNumber: status.queueNumber,
    );

    _paymentStatus = enriched;
    _step = 4;
    _verificationError = null;
    await _savePassToWallet(enriched);
    await _clearDraftBookingState(prefsOnly: false);
  }

  Future<void> _clearDraftBookingState({required bool prefsOnly}) async {
    if (!prefsOnly) {
      _selectedServices = [];
      _purpose = '';
      _searchQuery = '';
      _applicationReference = null;
      _merchantReference = null;
      _checkoutUrl = null;
      _isServicesMinimized = false;
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_keySelectedServices);
    await prefs.remove(_keySelectedServicesDate);
    await prefs.remove(_keyActiveRef);
    await prefs.remove(_keyActiveMerchantRef);
    await prefs.remove(_keyPurpose);
  }

  Future<void> _savePassToWallet(VipPaymentStatus pass) async {
    if (pass.applicationReference.isEmpty) return;
    _savedPasses.removeWhere(
      (p) => p.applicationReference == pass.applicationReference,
    );
    _savedPasses.insert(0, pass);
    if (_savedPasses.length > 25) {
      _savedPasses = _savedPasses.sublist(0, 25);
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _keySavedPasses,
      jsonEncode(_savedPasses.map((p) => p.toJson()).toList()),
    );
  }

  Future<void> resetForNewApplication() async {
    stopPolling();
    _activeTabIndex = 0;
    _step = 1;
    _paymentStatus = null;
    _submitError = null;
    _verificationError = null;
    await _clearDraftBookingState(prefsOnly: false);
    notifyListeners();
  }

  Future<void> trackTicket({
    required String reference,
    required String phone,
  }) async {
    _isTracking = true;
    _trackError = null;
    _trackedTicket = null;
    notifyListeners();

    try {
      final result = await _api.trackApplication(
        reference: reference,
        phone: phone,
      );
      _trackedTicket = result;
      if (result.isConfirmed) {
        await _savePassToWallet(result);
      }
    } catch (e) {
      _trackError = e.toString();
    } finally {
      _isTracking = false;
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _pollingTimer?.cancel();
    super.dispose();
  }
}
