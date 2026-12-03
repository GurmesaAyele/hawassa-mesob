import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';
import '../models/vip_models.dart';

class ApiException implements Exception {
  ApiException(this.message, {this.statusCode, this.data});
  final String message;
  final int? statusCode;
  final Map<String, dynamic>? data;

  @override
  String toString() => message;
}

class VipApiService {
  VipApiService({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;
  static const Duration _timeout = Duration(seconds: 30);

  Map<String, String> get _jsonHeaders => const {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };

  Future<List<Institution>> fetchInstitutions(AppLanguage language) async {
    final locale = language.localeCode;
    final uri = Uri.parse(
      '${ApiConfig.baseUrl}${ApiConfig.institutions}?locale=$locale&includeServices=true&limit=50',
    );

    final response = await _client.get(uri, headers: _jsonHeaders).timeout(_timeout);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        'Failed to load institutions (${response.statusCode})',
        statusCode: response.statusCode,
      );
    }

    final decoded = jsonDecode(response.body);
    List<dynamic> rawList = [];
    if (decoded is List) {
      rawList = decoded;
    } else if (decoded is Map<String, dynamic>) {
      if (decoded['data'] is List) {
        rawList = decoded['data'] as List<dynamic>;
      } else if (decoded['institutions'] is List) {
        rawList = decoded['institutions'] as List<dynamic>;
      }
    }

    final rawMaps = rawList.whereType<Map<String, dynamic>>().toList();
    final institutions = rawMaps.map(Institution.fromJson).toList();

    // Only hydrate institutions whose response omitted the 'services' array
    final hydrated = await Future.wait(
      List.generate(institutions.length, (i) async {
        final inst = institutions[i];
        final hasServicesField = rawMaps[i]['services'] is List;
        if (hasServicesField || inst.services.isNotEmpty || inst.serviceCount == 0) {
          return inst;
        }
        try {
          final detailUri = Uri.parse(
            '${ApiConfig.baseUrl}${ApiConfig.institutions}/${inst.id}?locale=$locale',
          );
          final detailRes =
              await _client.get(detailUri, headers: _jsonHeaders).timeout(_timeout);
          if (detailRes.statusCode >= 200 && detailRes.statusCode < 300) {
            final detailJson = jsonDecode(detailRes.body);
            final payload = detailJson is Map<String, dynamic> && detailJson['data'] is Map<String, dynamic>
                ? detailJson['data'] as Map<String, dynamic>
                : (detailJson is Map<String, dynamic> ? detailJson : <String, dynamic>{});
            final rawServices = payload['services'];
            if (rawServices is List) {
              final services = rawServices
                  .whereType<Map<String, dynamic>>()
                  .map((s) => ServiceItem.fromJson(s, inst))
                  .where((s) => s.vipAvailable && s.isActive)
                  .toList();
              return inst.copyWith(services: services);
            }
          }
        } catch (_) {
          // Graceful fallback if single institution detail fails
        }
        return inst;
      }),
    );

    return hydrated;
  }

  /// Submits a VIP application. Reuses an existing active reference on HTTP 409.
  Future<({String reference, VipPaymentStatus? statusPreview})> submitVipApplication({
    required String citizenName,
    required String citizenPhone,
    required String citizenEmail,
    required List<String> serviceIds,
    required String purpose,
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}${ApiConfig.vipTickets}');
    final body = jsonEncode({
      'citizenName': citizenName.trim(),
      'citizenPhone': citizenPhone.trim(),
      'email': citizenEmail.trim(),
      'serviceIds': serviceIds,
      'serviceId': serviceIds.first,
      'purpose': purpose.trim(),
    });

    final response = await _client
        .post(uri, headers: _jsonHeaders, body: body)
        .timeout(_timeout);

    final decoded = _tryDecodeMap(response.body);

    // Handle 409 duplicate active application gracefully just like VIPTicket.jsx
    if (response.statusCode == 409) {
      final data = decoded['data'];
      if (data is Map<String, dynamic> && data['reference'] != null) {
        return (
          reference: data['reference'].toString(),
          statusPreview: null,
        );
      }
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      final msg = decoded['error']?.toString() ??
          decoded['message']?.toString() ??
          'Server error (${response.statusCode})';
      throw ApiException(msg, statusCode: response.statusCode, data: decoded);
    }

    final data = decoded['data'];
    if (decoded['success'] == true && data is Map<String, dynamic>) {
      final ref = (data['reference'] ?? data['ticketCode'] ?? '').toString();
      if (ref.isEmpty) {
        throw ApiException('Server did not return an application reference.');
      }
      return (
        reference: ref,
        statusPreview: VipPaymentStatus.fromJson(data),
      );
    }

    throw ApiException('Invalid response from server. Please try again.');
  }

  /// Initializes Chapa hosted checkout for the given VIP reference.
  /// Returns checkoutUrl, or throws 409 ApiException if already confirmed/paid.
  Future<({String checkoutUrl, String? merchantReference})> initializePayment({
    required String reference,
    required String email,
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}${ApiConfig.vipPaymentsInitialize}');
    final body = jsonEncode({
      'reference': reference,
      'email': email.trim(),
      'returnUrl': ApiConfig.returnUrlFor(reference),
    });

    final response = await _client
        .post(uri, headers: _jsonHeaders, body: body)
        .timeout(_timeout);

    final decoded = _tryDecodeMap(response.body);

    if (response.statusCode == 409) {
      throw ApiException(
        decoded['error']?.toString() ?? 'This application has already been processed.',
        statusCode: 409,
        data: decoded,
      );
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        decoded['error']?.toString() ??
            decoded['message']?.toString() ??
            'Failed to initialize payment (${response.statusCode})',
        statusCode: response.statusCode,
        data: decoded,
      );
    }

    final data = decoded['data'];
    if (decoded['success'] == true &&
        data is Map<String, dynamic> &&
        data['checkoutUrl'] != null) {
      return (
        checkoutUrl: data['checkoutUrl'].toString(),
        merchantReference: data['merchantReference']?.toString(),
      );
    }

    throw ApiException('Invalid payment response from server.');
  }

  Future<VipPaymentStatus> checkPaymentStatus(String reference) async {
    final uri = Uri.parse(
      '${ApiConfig.baseUrl}${ApiConfig.vipPaymentsStatus}/${Uri.encodeComponent(reference)}',
    );
    final response = await _client.get(
      uri,
      headers: {
        ..._jsonHeaders,
        'Cache-Control': 'no-store, no-cache',
      },
    ).timeout(_timeout);

    final decoded = _tryDecodeMap(response.body);
    if (response.statusCode == 404) {
      // Fallback to direct ticket reference lookup
      return lookupTicketByReference(reference);
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        decoded['error']?.toString() ?? 'Failed to check payment status.',
        statusCode: response.statusCode,
      );
    }

    final data = decoded['data'];
    if (decoded['success'] == true && data is Map<String, dynamic>) {
      return VipPaymentStatus.fromJson(data);
    }
    throw ApiException(decoded['error']?.toString() ?? 'Unable to verify payment status.');
  }

  Future<VipPaymentStatus?> verifyPayment(String reference) async {
    final uri = Uri.parse(
      '${ApiConfig.baseUrl}${ApiConfig.vipPaymentsVerify}/${Uri.encodeComponent(reference)}',
    );
    final response = await _client.get(
      uri,
      headers: {
        ..._jsonHeaders,
        'Cache-Control': 'no-store, no-cache',
      },
    ).timeout(_timeout);
    final decoded = _tryDecodeMap(response.body);
    final data = decoded['data'];
    if (data is Map<String, dynamic>) {
      return VipPaymentStatus.fromJson(data);
    }
    if (response.statusCode == 404) {
      try {
        return await lookupTicketByReference(reference);
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  Future<VipPaymentStatus> lookupTicketByReference(String reference) async {
    final uri = Uri.parse(
      '${ApiConfig.baseUrl}${ApiConfig.vipTicketReference}/${Uri.encodeComponent(reference)}',
    );
    final response = await _client.get(uri, headers: _jsonHeaders).timeout(_timeout);
    final decoded = _tryDecodeMap(response.body);

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        decoded['error']?.toString() ?? 'Ticket reference not found.',
        statusCode: response.statusCode,
      );
    }

    final data = decoded['data'];
    if (decoded['success'] == true && data is Map<String, dynamic>) {
      return VipPaymentStatus.fromJson(data);
    }
    throw ApiException('Invalid ticket data returned from server.');
  }

  Future<VipPaymentStatus> trackApplication({
    required String reference,
    required String phone,
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}${ApiConfig.vipTrack}');
    final response = await _client
        .post(
          uri,
          headers: _jsonHeaders,
          body: jsonEncode({
            'reference': reference.trim(),
            'phone': phone.trim(),
          }),
        )
        .timeout(_timeout);

    final decoded = _tryDecodeMap(response.body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        decoded['error']?.toString() ??
            'No matching VIP application found with that reference and phone.',
        statusCode: response.statusCode,
      );
    }

    final data = decoded['data'];
    if (decoded['success'] == true && data is Map<String, dynamic>) {
      return VipPaymentStatus.fromJson(data);
    }
    throw ApiException('Unable to track application.');
  }

  Future<QueueAvailability> fetchQueueAvailability({String? reference}) async {
    final query = reference != null && reference.isNotEmpty
        ? '?reference=${Uri.encodeComponent(reference)}'
        : '';
    final uri = Uri.parse('${ApiConfig.baseUrl}${ApiConfig.vipQueueAvailability}$query');
    final response = await _client.get(uri, headers: _jsonHeaders).timeout(_timeout);
    final decoded = _tryDecodeMap(response.body);

    if (response.statusCode >= 200 && response.statusCode < 300) {
      final data = decoded['data'] is Map<String, dynamic>
          ? decoded['data'] as Map<String, dynamic>
          : decoded;
      return QueueAvailability.fromJson(data);
    }
    throw ApiException('Failed to fetch queue availability.');
  }

  Future<({List<DashboardCounter> counters, QueueAvailability availability})>
      fetchLiveDashboard(AppLanguage language) async {
    final uri = Uri.parse(
      '${ApiConfig.baseUrl}${ApiConfig.vipDashboard}?locale=${language.localeCode}',
    );
    final response = await _client.get(uri, headers: _jsonHeaders).timeout(_timeout);
    final decoded = _tryDecodeMap(response.body);

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException('Failed to load live VIP queue (${response.statusCode})');
    }

    final data = decoded['data'] is Map<String, dynamic>
        ? decoded['data'] as Map<String, dynamic>
        : decoded;

    final rawCounters =
        (data['staffCounters'] ?? data['deskCounters'] ?? const []) as List<dynamic>;
    final counters = rawCounters
        .whereType<Map<String, dynamic>>()
        .map(DashboardCounter.fromJson)
        .toList();

    final availability = QueueAvailability.fromJson(data);
    return (counters: counters, availability: availability);
  }

  Map<String, dynamic> _tryDecodeMap(String raw) {
    try {
      final parsed = jsonDecode(raw);
      return parsed is Map<String, dynamic> ? parsed : <String, dynamic>{};
    } catch (_) {
      return <String, dynamic>{};
    }
  }
}
