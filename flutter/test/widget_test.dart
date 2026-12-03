import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hawassa_mesob_vip/config/api_config.dart';
import 'package:hawassa_mesob_vip/main.dart';
import 'package:hawassa_mesob_vip/models/vip_models.dart';
import 'package:hawassa_mesob_vip/providers/vip_provider.dart';
import 'package:hawassa_mesob_vip/services/vip_api_service.dart';
import 'package:hawassa_mesob_vip/widgets/vip_ticket_pass_card.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _FakeVipApiService extends VipApiService {
  bool confirmOnVerify = true;
  bool throwOnFetch = false;

  @override
  Future<List<Institution>> fetchInstitutions(AppLanguage language) async {
    if (throwOnFetch) throw Exception('Offline');
    return [
      const Institution(
        id: 'inst-1',
        rawName: {
          'en': 'Hawassa Revenue',
          'am': 'የሀዋሳ ገቢዎች',
          'sid': 'Hawassa Gimbo',
        },
        floorRoomNumber: 'Floor 1, Room 102',
        serviceCount: 1,
        services: [
          ServiceItem(
            id: 'srv-1',
            rawTitle: {
              'en': 'Tax Clearance Certificate',
              'am': 'የግብር ነጻ ማረጋገጫ',
              'sid': 'Gimbo Qulqullaa',
            },
            rawDescription: {'en': 'Priority VIP tax clearance'},
            estimatedFee: 0,
            processingDays: 1,
          ),
        ],
      ),
    ];
  }

  @override
  Future<QueueAvailability> fetchQueueAvailability({String? reference}) async {
    return const QueueAvailability(
      acceptingCustomers: true,
      dailyCapacity: 50,
      placesRemaining: 42,
    );
  }

  @override
  Future<({String reference, VipPaymentStatus? statusPreview})> submitVipApplication({
    required String citizenName,
    required String citizenPhone,
    required String citizenEmail,
    required List<String> serviceIds,
    required String purpose,
  }) async {
    return (reference: 'VIP-999001-ABCD', statusPreview: null);
  }

  @override
  Future<({String checkoutUrl, String? merchantReference})> initializePayment({
    required String reference,
    required String email,
  }) async {
    return (
      checkoutUrl: 'https://checkout.chapa.co/checkout/payment/test-123',
      merchantReference: 'VP1234567890ABCDEF',
    );
  }

  @override
  Future<VipPaymentStatus?> verifyPayment(String reference) async {
    if (!confirmOnVerify) return null;
    return const VipPaymentStatus(
      applicationReference: 'VIP-999001-ABCD',
      merchantReference: 'VP1234567890ABCDEF',
      paymentStatus: 'SUCCESS',
      ticketStatus: 'CONFIRMED',
      amount: 1000,
      currency: 'ETB',
      paymentMethod: 'Chapa',
      citizenName: 'Abebe Kebede',
      isConfirmed: true,
      isVerified: true,
      isPending: false,
      canRetry: false,
      services: [
        ServiceItem(
          id: 'srv-1',
          rawTitle: {'en': 'Tax Clearance Certificate'},
          rawInstitutionName: {'en': 'Hawassa Revenue'},
        ),
      ],
    );
  }

  @override
  Future<VipPaymentStatus> checkPaymentStatus(String reference) async {
    return const VipPaymentStatus(
      applicationReference: 'VIP-999001-ABCD',
      paymentStatus: 'PENDING',
      ticketStatus: 'PENDING',
      isConfirmed: false,
      isVerified: false,
      isPending: true,
    );
  }
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('Splash screen shows welcome header and auto-navigates to HomeShell',
      (WidgetTester tester) async {
    final provider = VipProvider(apiService: _FakeVipApiService());
    await provider.loadInstitutions();
    await provider.loadQueueAvailability();

    await tester.pumpWidget(HawassaMesobVipApp(initialProvider: provider));
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.text('Welcome to Hawassa MESOB\nVIP Service'), findsOneWidget);
    expect(find.text('HAWASSA MESOB'), findsOneWidget);
    expect(find.text('ONE STOP SERVICE CENTER'), findsOneWidget);
    expect(find.text('VIP FAST TRACK'), findsOneWidget);

    // Wait for automatic navigation to HomeShell
    await tester.pump(const Duration(milliseconds: 1000));
    await tester.pump(const Duration(milliseconds: 350));

    expect(find.text('Hawassa MESOB Center'), findsOneWidget);
    expect(find.text('Welcome to Hawassa MESOB\nVIP Service'), findsNothing);
  });

  testWidgets('VIP app renders branding, searches services, and switches language',
      (WidgetTester tester) async {
    final provider = VipProvider(apiService: _FakeVipApiService());
    await provider.loadInstitutions();
    await provider.loadQueueAvailability();

    await tester.pumpWidget(
      HawassaMesobVipApp(initialProvider: provider, skipSplash: true),
    );
    await tester.pump(const Duration(milliseconds: 200));

    expect(find.text('Hawassa MESOB Center'), findsOneWidget);
    expect(find.text('Welcome to Hawassa MESOB\nVIP Service'), findsNothing);
    expect(find.text('VIP FAST TRACK'), findsOneWidget);
    expect(find.text('Hawassa Revenue'), findsOneWidget);

    // Search for the service and select it
    await tester.enterText(find.byType(TextField).first, 'Tax Clearance');
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.text('Tax Clearance Certificate'), findsOneWidget);
    await tester.tap(find.text('Tax Clearance Certificate'));
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.text('Proceed to Application'), findsOneWidget);

    // Switch language to Amharic
    await provider.setLanguage(AppLanguage.amharic);
    await tester.pump(const Duration(milliseconds: 200));

    expect(find.text('የሀዋሳ መሶብ ማዕከል'), findsOneWidget);
    expect(find.text('ወደ ማመልከቻ ቀጥል'), findsOneWidget);
  });

  testWidgets('VipTicketPassCard renders QR pass and reference',
      (WidgetTester tester) async {
    const pass = VipPaymentStatus(
      applicationReference: 'VIP-845123-A4B2',
      paymentStatus: 'SUCCESS',
      ticketStatus: 'CONFIRMED',
      amount: 1000,
      currency: 'ETB',
      paymentMethod: 'Chapa',
      citizenName: 'Abebe Kebede',
      isConfirmed: true,
      isVerified: true,
      isPending: false,
      services: [
        ServiceItem(
          id: 'srv-1',
          rawTitle: {'en': 'Tax Clearance Certificate'},
          rawInstitutionName: {'en': 'Hawassa Revenue'},
        ),
      ],
    );

    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            padding: EdgeInsets.all(16),
            child: VipTicketPassCard(
              pass: pass,
              language: AppLanguage.english,
              isDarkMode: true,
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('VIP TICKET'), findsOneWidget);
    expect(find.text('CONFIRMED'), findsOneWidget);
    expect(find.text('VIP-845123-A4B2'), findsOneWidget);
    expect(find.text('1000 ETB'), findsOneWidget);
    expect(find.text('Tax Clearance Certificate'), findsOneWidget);
  });

  test('Payment confirmation verifies ticket, clears selected services, and resets to home',
      () async {
    final api = _FakeVipApiService();
    final provider = VipProvider(apiService: api);
    await provider.init();
    await provider.loadInstitutions();

    final service = provider.institutions.first.services.first;
    await provider.toggleServiceSelection(service, provider.institutions.first);
    expect(provider.selectedServices.length, 1);

    await provider.updateFormFields(
      name: 'Abebe Kebede',
      phone: '0911223344',
      email: 'abebe@example.com',
      purpose: 'Tax clearance',
    );
    final url = await provider.submitAndInitializePayment();
    expect(url, isNotNull);

    final confirmed = await provider.checkPaymentStatusOnce(triggerVerify: true);
    expect(confirmed, isTrue);
    expect(provider.step, 4);
    expect(provider.savedPasses.length, 1);
    // Selected services must be cleared immediately after confirmation
    expect(provider.selectedServices, isEmpty);

    // Step 4 ticket still retains the ticket's services
    expect(provider.finalTicketServices.length, 1);

    // Cannot jump back into VIP ticket form from Step 4
    provider.setStep(2);
    expect(provider.step, 4);

    // Returning home resets cleanly to Step 1 on tab 0
    await provider.resetForNewApplication();
    expect(provider.activeTabIndex, 0);
    expect(provider.step, 1);
    expect(provider.selectedServices, isEmpty);
    expect(provider.paymentStatus, isNull);
  });

  test('Init discards stale selected services from previous day and loads cached institutions',
      () async {
    SharedPreferences.setMockInitialValues({
      'vip_selected_services_date': '2020-01-01',
      'vip_selected_services':
          '[{"id":"srv-old","title":{"en":"Old Service"}}]',
      'vip_cached_institutions':
          '[{"id":"inst-cached","name":{"en":"Cached Bureau"},"services":[]}]',
    });

    final api = _FakeVipApiService()..throwOnFetch = true;
    final provider = VipProvider(apiService: api);
    await provider.init();

    // Cached institution is immediately available even before network succeeds
    expect(provider.institutions.length, 1);
    expect(provider.institutions.first.localizedName(AppLanguage.english),
        'Cached Bureau');
    // Stale selection from an earlier day is automatically discarded
    expect(provider.selectedServices, isEmpty);
  });
}
