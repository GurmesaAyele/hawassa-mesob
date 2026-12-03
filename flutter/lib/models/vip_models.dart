import '../config/api_config.dart';

class ServiceItem {
  const ServiceItem({
    required this.id,
    required this.rawTitle,
    this.rawDescription = '',
    this.rawRequirements = const [],
    this.estimatedFee,
    this.processingDays,
    this.durationText,
    this.costText,
    this.isActive = true,
    this.vipAvailable = true,
    this.institutionId,
    this.rawInstitutionName,
    this.institutionFloorRoom,
    this.institutionLogo,
  });

  final String id;
  final dynamic rawTitle;
  final dynamic rawDescription;
  final List<dynamic> rawRequirements;
  final num? estimatedFee;
  final int? processingDays;
  final String? durationText;
  final String? costText;
  final bool isActive;
  final bool vipAvailable;
  final String? institutionId;
  final dynamic rawInstitutionName;
  final String? institutionFloorRoom;
  final String? institutionLogo;

  String localizedTitle(AppLanguage lang) {
    final resolved = ApiConfig.resolveLocalizedValue(rawTitle, lang);
    return resolved.isNotEmpty ? resolved : 'VIP Service';
  }

  String localizedDescription(AppLanguage lang) =>
      ApiConfig.resolveLocalizedValue(rawDescription, lang);

  String localizedInstitutionName(AppLanguage lang) =>
      ApiConfig.resolveLocalizedValue(rawInstitutionName, lang);

  List<String> localizedRequirements(AppLanguage lang) => rawRequirements
      .map((r) => ApiConfig.resolveLocalizedValue(r, lang))
      .where((s) => s.isNotEmpty)
      .toList();

  ServiceItem withInstitution(Institution inst) {
    return ServiceItem(
      id: id,
      rawTitle: rawTitle,
      rawDescription: rawDescription,
      rawRequirements: rawRequirements,
      estimatedFee: estimatedFee,
      processingDays: processingDays,
      durationText: durationText,
      costText: costText,
      isActive: isActive,
      vipAvailable: vipAvailable,
      institutionId: institutionId ?? inst.id,
      rawInstitutionName: rawInstitutionName ?? inst.rawName,
      institutionFloorRoom: institutionFloorRoom ?? inst.floorRoomNumber,
      institutionLogo: institutionLogo ?? inst.logo,
    );
  }

  factory ServiceItem.fromJson(Map<String, dynamic> json, [Institution? inst]) {
    final provider = json['provider'] is Map<String, dynamic>
        ? json['provider'] as Map<String, dynamic>
        : null;

    return ServiceItem(
      id: (json['id'] ?? '').toString(),
      rawTitle: json['title'] ?? json['name'] ?? 'VIP Service',
      rawDescription: json['description'] ?? '',
      rawRequirements: (json['requirements'] ?? json['requiredDocuments']) is List
          ? List<dynamic>.from(json['requirements'] ?? json['requiredDocuments'])
          : const [],
      estimatedFee: json['estimatedFee'] is num
          ? json['estimatedFee'] as num
          : num.tryParse('${json['estimatedFee']}'),
      processingDays: json['processingDays'] is int
          ? json['processingDays'] as int
          : int.tryParse('${json['processingDays']}'),
      durationText: json['duration']?.toString(),
      costText: json['cost']?.toString(),
      isActive: json['isActive'] is bool ? json['isActive'] as bool : true,
      vipAvailable:
          json['vipAvailable'] is bool ? json['vipAvailable'] as bool : true,
      institutionId:
          json['institutionId']?.toString() ?? provider?['id']?.toString() ?? inst?.id,
      rawInstitutionName:
          json['institutionName'] ?? provider?['name'] ?? inst?.rawName,
      institutionFloorRoom: json['floorRoomNumber']?.toString() ??
          provider?['floorRoomNumber']?.toString() ??
          inst?.floorRoomNumber,
      institutionLogo: json['institutionLogo']?.toString() ??
          provider?['icon']?.toString() ??
          inst?.logo,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': rawTitle,
        'description': rawDescription,
        'requirements': rawRequirements,
        'estimatedFee': estimatedFee,
        'processingDays': processingDays,
        'duration': durationText,
        'cost': costText,
        'isActive': isActive,
        'vipAvailable': vipAvailable,
        'institutionId': institutionId,
        'institutionName': rawInstitutionName,
        'floorRoomNumber': institutionFloorRoom,
        'institutionLogo': institutionLogo,
      };
}

class Institution {
  const Institution({
    required this.id,
    required this.rawName,
    this.rawDescription = '',
    this.code = '',
    this.logo,
    this.bgColor,
    this.floorRoomNumber,
    this.contactPhone,
    this.serviceCount = 0,
    this.services = const [],
  });

  final String id;
  final dynamic rawName;
  final dynamic rawDescription;
  final String code;
  final String? logo;
  final String? bgColor;
  final String? floorRoomNumber;
  final String? contactPhone;
  final int serviceCount;
  final List<ServiceItem> services;

  String localizedName(AppLanguage lang) {
    final val = ApiConfig.resolveLocalizedValue(rawName, lang);
    return val.isNotEmpty ? val : 'MESOB Institution';
  }

  String localizedDescription(AppLanguage lang) =>
      ApiConfig.resolveLocalizedValue(rawDescription, lang);

  Institution copyWith({List<ServiceItem>? services}) {
    return Institution(
      id: id,
      rawName: rawName,
      rawDescription: rawDescription,
      code: code,
      logo: logo,
      bgColor: bgColor,
      floorRoomNumber: floorRoomNumber,
      contactPhone: contactPhone,
      serviceCount: serviceCount,
      services: services ?? this.services,
    );
  }

  factory Institution.fromJson(Map<String, dynamic> json) {
    final inst = Institution(
      id: (json['id'] ?? '').toString(),
      rawName: json['name'] ?? 'Institution',
      rawDescription: json['description'] ?? '',
      code: (json['code'] ?? '').toString(),
      logo: (json['logo'] ?? json['logoUrl'] ?? json['icon'])?.toString(),
      bgColor: json['bgColor']?.toString(),
      floorRoomNumber: json['floorRoomNumber']?.toString(),
      contactPhone: json['contactPhone']?.toString(),
      serviceCount: json['serviceCount'] is int
          ? json['serviceCount'] as int
          : int.tryParse('${json['serviceCount']}') ?? 0,
    );

    final rawServices = json['services'];
    final parsedServices = rawServices is List
        ? rawServices
            .whereType<Map<String, dynamic>>()
            .map((s) => ServiceItem.fromJson(s, inst))
            .where((s) => s.vipAvailable && s.isActive)
            .toList()
        : <ServiceItem>[];

    return inst.copyWith(services: parsedServices);
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': rawName,
        'description': rawDescription,
        'code': code,
        'logo': logo,
        'bgColor': bgColor,
        'floorRoomNumber': floorRoomNumber,
        'contactPhone': contactPhone,
        'serviceCount': serviceCount,
        'services': services.map((s) => s.toJson()).toList(),
      };
}

class VipPaymentStatus {
  const VipPaymentStatus({
    required this.applicationReference,
    this.merchantReference,
    this.paymentStatus = 'PENDING',
    this.ticketStatus = 'PENDING',
    this.amount = 1000,
    this.currency = 'ETB',
    this.paymentMethod,
    this.checkoutUrl,
    this.qrCodeUrl,
    this.citizenName,
    this.citizenPhone,
    this.email,
    this.errorMessage,
    this.isConfirmed = false,
    this.isVerified = false,
    this.isPending = true,
    this.canRetry = false,
    this.services = const [],
    this.queueDisplay,
    this.queueNumber,
  });

  final String applicationReference;
  final String? merchantReference;
  final String paymentStatus;
  final String ticketStatus;
  final num amount;
  final String currency;
  final String? paymentMethod;
  final String? checkoutUrl;
  final String? qrCodeUrl;
  final String? citizenName;
  final String? citizenPhone;
  final String? email;
  final String? errorMessage;
  final bool isConfirmed;
  final bool isVerified;
  final bool isPending;
  final bool canRetry;
  final List<ServiceItem> services;
  final String? queueDisplay;
  final int? queueNumber;

  factory VipPaymentStatus.fromJson(Map<String, dynamic> json) {
    final ticketStatus = (json['ticketStatus'] ?? json['status'] ?? 'PENDING').toString();
    final paymentStatus = (json['paymentStatus'] ?? 'PENDING').toString();
    final confirmedByStatus =
        ['CONFIRMED', 'QUEUED', 'SERVING', 'USED'].contains(ticketStatus) ||
            paymentStatus == 'SUCCESS';

    final rawServices = json['services'];
    final parsedServices = rawServices is List
        ? rawServices
            .whereType<Map<String, dynamic>>()
            .map((s) => ServiceItem.fromJson(s))
            .toList()
        : <ServiceItem>[];

    final queueMap = json['queue'] is Map<String, dynamic>
        ? json['queue'] as Map<String, dynamic>
        : null;

    return VipPaymentStatus(
      applicationReference:
          (json['applicationReference'] ?? json['ticketCode'] ?? json['reference'] ?? '')
              .toString(),
      merchantReference: json['merchantReference']?.toString(),
      paymentStatus: paymentStatus,
      ticketStatus: ticketStatus,
      amount: json['amount'] is num
          ? json['amount'] as num
          : (num.tryParse('${json['amount']}') ??
              (json['vipFee'] is num
                  ? json['vipFee'] as num
                  : (num.tryParse('${json['vipFee']}') ?? 1000))),
      currency: (json['currency'] ?? 'ETB').toString(),
      paymentMethod: json['paymentMethod']?.toString(),
      checkoutUrl: json['checkoutUrl']?.toString(),
      qrCodeUrl: json['qrCodeUrl']?.toString(),
      citizenName: (json['citizenName'] ?? json['maskedCitizenName'])?.toString(),
      citizenPhone: (json['citizenPhone'] ?? json['maskedPhone'])?.toString(),
      email: (json['email'] ?? json['maskedEmail'])?.toString(),
      errorMessage: json['errorMessage']?.toString(),
      isConfirmed: (json['isConfirmed'] == true) || confirmedByStatus,
      isVerified: (json['isVerified'] == true) || paymentStatus == 'SUCCESS',
      isPending: json['isPending'] is bool
          ? json['isPending'] as bool
          : !confirmedByStatus,
      canRetry: json['canRetry'] == true,
      services: parsedServices,
      queueDisplay: queueMap?['queueDisplay']?.toString(),
      queueNumber: queueMap?['queueNumber'] is int
          ? queueMap!['queueNumber'] as int
          : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'applicationReference': applicationReference,
        'merchantReference': merchantReference,
        'paymentStatus': paymentStatus,
        'ticketStatus': ticketStatus,
        'amount': amount,
        'currency': currency,
        'paymentMethod': paymentMethod,
        'checkoutUrl': checkoutUrl,
        'qrCodeUrl': qrCodeUrl,
        'citizenName': citizenName,
        'citizenPhone': citizenPhone,
        'email': email,
        'isConfirmed': isConfirmed,
        'isVerified': isVerified,
        'isPending': isPending,
        'canRetry': canRetry,
        'services': services.map((s) => s.toJson()).toList(),
      };
}

class QueueAvailability {
  const QueueAvailability({
    this.acceptingCustomers = true,
    this.dailyCapacity = 50,
    this.placesRemaining = 50,
    this.customersWaiting = 0,
    this.customersServing = 0,
    this.customersCompletedToday = 0,
    this.estimatedWaitText,
    this.message,
  });

  final bool acceptingCustomers;
  final int dailyCapacity;
  final int placesRemaining;
  final int customersWaiting;
  final int customersServing;
  final int customersCompletedToday;
  final String? estimatedWaitText;
  final String? message;

  factory QueueAvailability.fromJson(Map<String, dynamic> json) {
    final capacity = json['capacity'] is Map<String, dynamic>
        ? json['capacity'] as Map<String, dynamic>
        : json;
    final counts = json['counts'] is Map<String, dynamic>
        ? json['counts'] as Map<String, dynamic>
        : json;
    final wait = json['waitingTime'] is Map<String, dynamic>
        ? json['waitingTime'] as Map<String, dynamic>
        : null;

    return QueueAvailability(
      acceptingCustomers: json['acceptingCustomers'] is bool
          ? json['acceptingCustomers'] as bool
          : (json['isCapacityAvailable'] is bool
              ? json['isCapacityAvailable'] as bool
              : true),
      dailyCapacity: (capacity['dailyCapacity'] ?? 50) as int,
      placesRemaining: (capacity['placesRemaining'] ?? 50) as int,
      customersWaiting:
          (counts['customersWaiting'] ?? counts['waitingCount'] ?? 0) as int,
      customersServing:
          (counts['customersServing'] ?? counts['servingCount'] ?? 0) as int,
      customersCompletedToday:
          (counts['customersCompletedToday'] ?? counts['completedCount'] ?? 0) as int,
      estimatedWaitText: wait?['message']?.toString(),
      message: json['message']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'acceptingCustomers': acceptingCustomers,
        'capacity': {
          'dailyCapacity': dailyCapacity,
          'placesRemaining': placesRemaining,
        },
        'counts': {
          'customersWaiting': customersWaiting,
          'customersServing': customersServing,
          'customersCompletedToday': customersCompletedToday,
        },
        if (estimatedWaitText != null)
          'waitingTime': {'message': estimatedWaitText},
        'message': message,
      };
}

class DashboardCounter {
  const DashboardCounter({
    required this.institutionName,
    required this.roomNumber,
    required this.staffName,
    required this.pendingCount,
  });

  final String institutionName;
  final String roomNumber;
  final String staffName;
  final int pendingCount;

  factory DashboardCounter.fromJson(Map<String, dynamic> json) {
    return DashboardCounter(
      institutionName: (json['institutionName'] ?? 'MESOB Center').toString(),
      roomNumber: (json['roomNumber'] ?? 'Counter').toString(),
      staffName: (json['staffName'] ?? 'Desk Officer').toString(),
      pendingCount:
          (json['pendingCount'] ?? json['number'] ?? 0) as int,
    );
  }
}
