enum AppLanguage {
  english('English', 'en', 'EN'),
  amharic('Amharic', 'am', 'አማ'),
  sidama('Sidama', 'sid', 'SID');

  const AppLanguage(this.storageName, this.localeCode, this.shortLabel);
  final String storageName;
  final String localeCode;
  final String shortLabel;

  static AppLanguage fromStorage(String? value) {
    for (final lang in AppLanguage.values) {
      if (lang.storageName == value || lang.localeCode == value) {
        return lang;
      }
    }
    return AppLanguage.english;
  }
}

class ApiConfig {
  // Same production backend server as the Hawassa MESOB web app
  static const String baseUrl = 'https://hawassa-mesob-api.onrender.com';
  static const String webClientUrl = 'https://hawassa-mesob.vercel.app';

  // Endpoints
  static const String institutions = '/api/institutions';
  static const String services = '/api/services';
  static const String vipServices = '/api/services/vip';
  static const String vipTickets = '/api/vip-tickets';
  static const String vipTrack = '/api/vip-tickets/track';
  static const String vipTicketReference = '/api/vip-tickets/reference';
  static const String vipQueueAvailability = '/api/vip-tickets/queue/availability';
  static const String vipQueueStatus = '/api/vip-tickets/queue/status';
  static const String vipDashboard = '/api/vip-dashboard';
  static const String vipPaymentsInitialize = '/api/vip-payments/initialize';
  static const String vipPaymentsStatus = '/api/vip-payments/status';
  static const String vipPaymentsVerify = '/api/vip-payments/verify';

  static String returnUrlFor(String reference) =>
      '$webClientUrl/vip/payment/callback?reference=${Uri.encodeComponent(reference)}';

  static String resolveMediaUrl(String? path) {
    if (path == null || path.trim().isEmpty) return '';
    final trimmed = path.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    final cleanPath = trimmed.startsWith('/') ? trimmed : '/$trimmed';
    return '$baseUrl$cleanPath';
  }

  /// Safely extracts a localized string from a multilingual map or string.
  static String resolveLocalizedValue(
    dynamic val, [
    AppLanguage language = AppLanguage.english,
  ]) {
    if (val == null) return '';
    if (val is String) return val;
    if (val is num || val is bool) return val.toString();
    if (val is Map) {
      final locale = language.localeCode;
      final byLocale = val[locale];
      if (byLocale is String && byLocale.trim().isNotEmpty) return byLocale;

      final byName = val[language.storageName.toLowerCase()];
      if (byName is String && byName.trim().isNotEmpty) return byName;

      for (final key in ['en', 'am', 'sid']) {
        final fallback = val[key];
        if (fallback is String && fallback.trim().isNotEmpty) return fallback;
      }

      for (final entry in val.values) {
        if (entry is String && entry.trim().isNotEmpty) return entry;
      }
      return '';
    }
    return val.toString();
  }
}
