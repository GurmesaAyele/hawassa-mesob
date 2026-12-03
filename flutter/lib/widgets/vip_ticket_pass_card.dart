import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:share_plus/share_plus.dart';
import '../config/api_config.dart';
import '../config/app_theme.dart';
import '../l10n/app_strings.dart';
import '../models/vip_models.dart';

class VipTicketPassCard extends StatefulWidget {
  const VipTicketPassCard({
    super.key,
    required this.pass,
    required this.language,
    required this.isDarkMode,
    this.fallbackCitizenName,
    this.fallbackServices = const [],
    this.showZoomToolbar = true,
  });

  final VipPaymentStatus pass;
  final AppLanguage language;
  final bool isDarkMode;
  final String? fallbackCitizenName;
  final List<ServiceItem> fallbackServices;
  final bool showZoomToolbar;

  @override
  State<VipTicketPassCard> createState() => _VipTicketPassCardState();
}

class _VipTicketPassCardState extends State<VipTicketPassCard> {
  double _zoom = 1.0;
  bool _isGeneratingPdf = false;

  String tr(String key) => AppStrings.get(widget.language, key);

  List<ServiceItem> get _services {
    final list = <ServiceItem>[];
    final seen = <String>{};
    for (final s in [...widget.pass.services, ...widget.fallbackServices]) {
      final key = s.id.isNotEmpty ? s.id : s.localizedTitle(widget.language);
      if (key.isNotEmpty && seen.add(key)) {
        list.add(s);
      }
    }
    return list;
  }

  String get _citizenName {
    final name = widget.pass.citizenName;
    if (name != null && name.trim().isNotEmpty) return name.trim();
    return widget.fallbackCitizenName?.trim() ?? '';
  }

  Future<Uint8List> _buildPdfBytes() async {
    final doc = pw.Document();
    final ref = widget.pass.applicationReference;
    final services = _services;

    doc.addPage(
      pw.Page(
        pageFormat: PdfPageFormat.a5,
        margin: const pw.EdgeInsets.all(24),
        build: (pw.Context ctx) {
          return pw.Container(
            decoration: pw.BoxDecoration(
              color: PdfColors.white,
              border: pw.Border.all(
                color: PdfColor.fromHex('#CB9D2A'),
                width: 2.5,
              ),
              borderRadius: pw.BorderRadius.circular(18),
            ),
            padding: const pw.EdgeInsets.all(18),
            child: pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Row(
                  mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                  children: [
                    pw.Text(
                      'VIP TICKET',
                      style: pw.TextStyle(
                        fontSize: 20,
                        fontWeight: pw.FontWeight.bold,
                        color: PdfColor.fromHex('#B8860B'),
                      ),
                    ),
                    pw.Container(
                      padding: const pw.EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: pw.BoxDecoration(
                        color: PdfColor.fromHex('#ECFDF5'),
                        border: pw.Border.all(
                          color: PdfColor.fromHex('#34D399'),
                        ),
                        borderRadius: pw.BorderRadius.circular(12),
                      ),
                      child: pw.Text(
                        widget.pass.ticketStatus.toUpperCase(),
                        style: pw.TextStyle(
                          fontSize: 9,
                          fontWeight: pw.FontWeight.bold,
                          color: PdfColor.fromHex('#047857'),
                        ),
                      ),
                    ),
                  ],
                ),
                pw.SizedBox(height: 12),
                pw.Text(
                  'APPLICATION REFERENCE',
                  style: const pw.TextStyle(
                    fontSize: 8,
                    color: PdfColors.grey600,
                  ),
                ),
                pw.SizedBox(height: 2),
                pw.Text(
                  ref,
                  style: pw.TextStyle(
                    fontSize: 15,
                    fontWeight: pw.FontWeight.bold,
                    font: pw.Font.courierBold(),
                  ),
                ),
                pw.SizedBox(height: 10),
                pw.Row(
                  mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                  children: [
                    pw.Column(
                      crossAxisAlignment: pw.CrossAxisAlignment.start,
                      children: [
                        pw.Text(
                          'AMOUNT',
                          style: const pw.TextStyle(
                            fontSize: 8,
                            color: PdfColors.grey600,
                          ),
                        ),
                        pw.Text(
                          '${widget.pass.amount} ${widget.pass.currency}',
                          style: pw.TextStyle(
                            fontSize: 12,
                            fontWeight: pw.FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                    pw.Column(
                      crossAxisAlignment: pw.CrossAxisAlignment.start,
                      children: [
                        pw.Text(
                          'PAYMENT METHOD',
                          style: const pw.TextStyle(
                            fontSize: 8,
                            color: PdfColors.grey600,
                          ),
                        ),
                        pw.Text(
                          widget.pass.paymentMethod ?? 'Chapa',
                          style: pw.TextStyle(
                            fontSize: 12,
                            fontWeight: pw.FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                if (_citizenName.isNotEmpty) ...[
                  pw.SizedBox(height: 8),
                  pw.Divider(color: PdfColors.grey200),
                  pw.Row(
                    mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                    children: [
                      pw.Text(
                        'CITIZEN NAME',
                        style: const pw.TextStyle(
                          fontSize: 8,
                          color: PdfColors.grey600,
                        ),
                      ),
                      pw.Text(
                        _citizenName,
                        style: pw.TextStyle(
                          fontSize: 11,
                          fontWeight: pw.FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                ],
                pw.SizedBox(height: 8),
                pw.Divider(color: PdfColors.grey200),
                pw.Text(
                  'SELECTED SERVICES (${services.length})',
                  style: pw.TextStyle(
                    fontSize: 9,
                    fontWeight: pw.FontWeight.bold,
                    color: PdfColors.grey700,
                  ),
                ),
                pw.SizedBox(height: 6),
                if (services.isEmpty)
                  pw.Text('Fast-Track VIP Service & Priority Queue Access')
                else
                  ...services.map(
                    (s) => pw.Container(
                      margin: const pw.EdgeInsets.only(bottom: 4),
                      padding: const pw.EdgeInsets.all(6),
                      decoration: pw.BoxDecoration(
                        color: PdfColor.fromHex('#FFFBEB'),
                        border: pw.Border.all(
                          color: PdfColor.fromHex('#FDE68A'),
                        ),
                        borderRadius: pw.BorderRadius.circular(6),
                      ),
                      child: pw.Column(
                        crossAxisAlignment: pw.CrossAxisAlignment.start,
                        children: [
                          pw.Text(
                            s.localizedTitle(AppLanguage.english),
                            style: pw.TextStyle(
                              fontSize: 10,
                              fontWeight: pw.FontWeight.bold,
                            ),
                          ),
                          if (s.localizedInstitutionName(AppLanguage.english).isNotEmpty)
                            pw.Text(
                              s.localizedInstitutionName(AppLanguage.english),
                              style: pw.TextStyle(
                                fontSize: 8.5,
                                color: PdfColor.fromHex('#92400E'),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                pw.SizedBox(height: 12),
                pw.Divider(color: PdfColors.grey300, borderStyle: pw.BorderStyle.dashed),
                pw.SizedBox(height: 10),
                pw.Center(
                  child: pw.Column(
                    children: [
                      pw.Text(
                        'Your Digital VIP Ticket',
                        style: pw.TextStyle(
                          fontSize: 11,
                          fontWeight: pw.FontWeight.bold,
                        ),
                      ),
                      pw.SizedBox(height: 8),
                      pw.BarcodeWidget(
                        barcode: pw.Barcode.qrCode(),
                        data: ref,
                        width: 115,
                        height: 115,
                      ),
                      pw.SizedBox(height: 8),
                      pw.Text(
                        'Please check in at Hawassa MESOB Center to join the priority queue.',
                        textAlign: pw.TextAlign.center,
                        style: const pw.TextStyle(
                          fontSize: 8.5,
                          color: PdfColors.grey600,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
    return doc.save();
  }

  Future<void> _downloadOrSharePdf() async {
    setState(() => _isGeneratingPdf = true);
    try {
      final bytes = await _buildPdfBytes();
      await Printing.sharePdf(
        bytes: bytes,
        filename: 'VIP-Ticket-${widget.pass.applicationReference}.pdf',
      );
    } finally {
      if (mounted) setState(() => _isGeneratingPdf = false);
    }
  }

  Future<void> _printPdf() async {
    await Printing.layoutPdf(
      onLayout: (_) => _buildPdfBytes(),
      name: 'VIP-Ticket-${widget.pass.applicationReference}',
    );
  }

  Future<void> _sharePassText() async {
    final ref = widget.pass.applicationReference;
    final webLink = ApiConfig.returnUrlFor(ref);
    await Share.share(
      'Hawassa MESOB Center - VIP Ticket\nReference: $ref\nAmount: ${widget.pass.amount} ${widget.pass.currency}\nPass Link: $webLink',
      subject: 'Hawassa MESOB VIP Ticket ($ref)',
    );
  }

  @override
  Widget build(BuildContext context) {
    final services = _services;
    final notchBg =
        widget.isDarkMode ? MesobColors.darkBg : MesobColors.lightBg;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (widget.showZoomToolbar) ...[
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: MesobColors.darkSurface.withValues(alpha: 0.92),
              borderRadius: BorderRadius.circular(999),
              border: Border.all(color: MesobColors.darkBorder),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                IconButton(
                  visualDensity: VisualDensity.compact,
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(minWidth: 30, minHeight: 30),
                  onPressed: () => setState(
                    () => _zoom = (_zoom - 0.1).clamp(0.75, 1.25),
                  ),
                  icon: const Icon(Icons.remove_rounded,
                      size: 16, color: Colors.white70),
                ),
                GestureDetector(
                  onTap: () => setState(() => _zoom = 1.0),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    child: Text(
                      '${(_zoom * 100).round()}%',
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.w800,
                        fontSize: 12,
                        color: MesobColors.goldPrimary,
                      ),
                    ),
                  ),
                ),
                IconButton(
                  visualDensity: VisualDensity.compact,
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(minWidth: 30, minHeight: 30),
                  onPressed: () => setState(
                    () => _zoom = (_zoom + 0.1).clamp(0.75, 1.25),
                  ),
                  icon: const Icon(Icons.add_rounded,
                      size: 16, color: Colors.white70),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
        ],

        // Physical-Style White & Gold Perforated VIP Ticket Pass
        AnimatedScale(
          scale: _zoom,
          duration: const Duration(milliseconds: 180),
          alignment: Alignment.topCenter,
          child: Container(
            constraints: const BoxConstraints(maxWidth: 370),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(
                color: MesobColors.goldPrimary,
                width: 2.2,
              ),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x45000000),
                  blurRadius: 24,
                  offset: Offset(0, 12),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Top Section
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 18, 20, 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Header Row
                      Row(
                        children: [
                          Expanded(
                            child: Row(
                              children: [
                                ClipOval(
                                  child: Image.asset(
                                    'assets/images/favicon.png',
                                    width: 34,
                                    height: 34,
                                    fit: BoxFit.cover,
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Flexible(
                                  child: FittedBox(
                                    fit: BoxFit.scaleDown,
                                    alignment: Alignment.centerLeft,
                                    child: Text(
                                      tr('vipTicketTitle'),
                                      style: const TextStyle(
                                        fontSize: 20,
                                        fontWeight: FontWeight.w900,
                                        letterSpacing: 1.0,
                                        color: MesobColors.goldDark,
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: MesobColors.emeraldBg,
                              border: Border.all(color: MesobColors.emeraldBorder),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              widget.pass.isConfirmed
                                  ? tr('confirmed')
                                  : widget.pass.ticketStatus,
                              style: const TextStyle(
                                color: MesobColors.emeraldText,
                                fontWeight: FontWeight.w800,
                                fontSize: 10.5,
                                letterSpacing: 0.6,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),

                      // Reference Code with Copy button
                      Text(
                        tr('applicationReference').toUpperCase(),
                        style: const TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.1,
                          color: Color(0xFF94A3B8),
                        ),
                      ),
                      const SizedBox(height: 3),
                      InkWell(
                        onTap: () {
                          Clipboard.setData(
                            ClipboardData(text: widget.pass.applicationReference),
                          );
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(tr('copyRef')),
                              duration: const Duration(seconds: 2),
                            ),
                          );
                        },
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                widget.pass.applicationReference,
                                style: const TextStyle(
                                  fontFamily: 'monospace',
                                  fontSize: 18,
                                  fontWeight: FontWeight.w900,
                                  color: MesobColors.darkCardDeep,
                                ),
                              ),
                            ),
                            const Icon(
                              Icons.copy_rounded,
                              size: 16,
                              color: MesobColors.goldDark,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Amount & Payment Method
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  tr('amount').toUpperCase(),
                                  style: const TextStyle(
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: 1.0,
                                    color: Color(0xFF94A3B8),
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${widget.pass.amount} ${widget.pass.currency}',
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: MesobColors.darkCardDeep,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  tr('paymentMethod').toUpperCase(),
                                  style: const TextStyle(
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: 1.0,
                                    color: Color(0xFF94A3B8),
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  widget.pass.paymentMethod ?? 'Chapa',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: MesobColors.darkCardDeep,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),

                      if (_citizenName.isNotEmpty) ...[
                        const Divider(height: 22, color: Color(0xFFF1F5F9)),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              tr('citizenName').toUpperCase(),
                              style: const TextStyle(
                                fontSize: 9.5,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 1.0,
                                color: Color(0xFF94A3B8),
                              ),
                            ),
                            Flexible(
                              child: Text(
                                _citizenName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w800,
                                  color: MesobColors.darkSurface,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],

                      const Divider(height: 22, color: Color(0xFFF1F5F9)),

                      // Selected Services List
                      Row(
                        children: [
                          const Icon(
                            Icons.star_rounded,
                            size: 14,
                            color: MesobColors.goldPrimary,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            tr('selectedServices').toUpperCase(),
                            style: const TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 0.9,
                              color: MesobColors.slateMuted,
                            ),
                          ),
                          const Spacer(),
                          if (services.isNotEmpty)
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 7,
                                vertical: 2,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFFEF3C7),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                '${services.length}',
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w900,
                                  color: MesobColors.goldAmberText,
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 8),

                      if (services.isEmpty)
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: MesobColors.goldSoftBg,
                            border: Border.all(color: MesobColors.goldSoftBorder),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Row(
                            children: [
                              const Text(
                                '✦ ',
                                style: TextStyle(
                                  color: MesobColors.goldPrimary,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                              Expanded(
                                child: Text(
                                  tr('priorityQueueAccess'),
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: MesobColors.goldAmberText,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        )
                      else
                        ...services.map(
                          (service) => Container(
                            margin: const EdgeInsets.only(bottom: 6),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: MesobColors.goldSoftBg,
                              border: Border.all(color: MesobColors.goldSoftBorder),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 18,
                                  height: 18,
                                  decoration: const BoxDecoration(
                                    color: MesobColors.goldPrimary,
                                    shape: BoxShape.circle,
                                  ),
                                  child: const Icon(
                                    Icons.check_rounded,
                                    size: 12,
                                    color: Colors.white,
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        service.localizedTitle(widget.language),
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w800,
                                          color: MesobColors.darkCardDeep,
                                        ),
                                      ),
                                      if (service
                                          .localizedInstitutionName(widget.language)
                                          .isNotEmpty)
                                        Text(
                                          [
                                            service.localizedInstitutionName(
                                                widget.language),
                                            if (service.institutionFloorRoom != null &&
                                                service.institutionFloorRoom!.isNotEmpty)
                                              service.institutionFloorRoom!,
                                          ].join(' • '),
                                          style: const TextStyle(
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.w700,
                                            color: MesobColors.goldAmberText,
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                    ],
                  ),
                ),

                // Perforated Divider with Side Cutout Notches
                SizedBox(
                  height: 24,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: List.generate(
                            20,
                            (_) => Container(
                              width: 5,
                              height: 5,
                              decoration: const BoxDecoration(
                                color: Color(0xFFE2E8F0),
                                shape: BoxShape.circle,
                              ),
                            ),
                          ),
                        ),
                      ),
                      Positioned(
                        left: -12,
                        child: Container(
                          width: 24,
                          height: 24,
                          decoration: BoxDecoration(
                            color: notchBg,
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: MesobColors.goldPrimary,
                              width: 2,
                            ),
                          ),
                        ),
                      ),
                      Positioned(
                        right: -12,
                        child: Container(
                          width: 24,
                          height: 24,
                          decoration: BoxDecoration(
                            color: notchBg,
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: MesobColors.goldPrimary,
                              width: 2,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),

                // Bottom Section with QR Pass + Gold Scanner Brackets
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 18),
                  child: Column(
                    children: [
                      Text(
                        tr('yourDigitalTicket'),
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          color: MesobColors.darkSurface,
                        ),
                      ),
                      const SizedBox(height: 10),
                      CustomPaint(
                        painter: _GoldCornerBracketPainter(),
                        child: Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: const Color(0xFFF1F5F9)),
                          ),
                          child: QrImageView(
                            data: widget.pass.applicationReference,
                            version: QrVersions.auto,
                            size: 146,
                            backgroundColor: Colors.white,
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        tr('checkInInstructions'),
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 11,
                          height: 1.35,
                          color: MesobColors.slateMuted,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Action Buttons (PDF, Print, Share)
                      Row(
                        children: [
                          Expanded(
                            flex: 4,
                            child: ElevatedButton.icon(
                              onPressed:
                                  _isGeneratingPdf ? null : _downloadOrSharePdf,
                              style: ElevatedButton.styleFrom(
                                backgroundColor: MesobColors.darkSurface,
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 10,
                                ),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              icon: _isGeneratingPdf
                                  ? const SizedBox(
                                      width: 14,
                                      height: 14,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                        color: MesobColors.goldLight,
                                      ),
                                    )
                                  : const Icon(
                                      Icons.picture_as_pdf_rounded,
                                      size: 16,
                                      color: MesobColors.goldLight,
                                    ),
                              label: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  tr('downloadPdf'),
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            flex: 3,
                            child: ElevatedButton.icon(
                              onPressed: _printPdf,
                              style: ElevatedButton.styleFrom(
                                backgroundColor: MesobColors.darkSurface,
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 10,
                                ),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              icon: const Icon(
                                Icons.print_rounded,
                                size: 16,
                                color: MesobColors.goldLight,
                              ),
                              label: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  tr('printPass'),
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            flex: 3,
                            child: ElevatedButton.icon(
                              onPressed: _sharePassText,
                              style: ElevatedButton.styleFrom(
                                backgroundColor: MesobColors.darkSurface,
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 10,
                                ),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              icon: const Icon(
                                Icons.share_rounded,
                                size: 16,
                                color: MesobColors.goldLight,
                              ),
                              label: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  tr('sharePass'),
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _GoldCornerBracketPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = MesobColors.goldPrimary
      ..strokeWidth = 2.8
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    const len = 18.0;
    const pad = 4.0;

    // Top-left
    canvas.drawPath(
      Path()
        ..moveTo(pad, pad + len)
        ..lineTo(pad, pad)
        ..lineTo(pad + len, pad),
      paint,
    );
    // Top-right
    canvas.drawPath(
      Path()
        ..moveTo(size.width - pad - len, pad)
        ..lineTo(size.width - pad, pad)
        ..lineTo(size.width - pad, pad + len),
      paint,
    );
    // Bottom-left
    canvas.drawPath(
      Path()
        ..moveTo(pad, size.height - pad - len)
        ..lineTo(pad, size.height - pad)
        ..lineTo(pad + len, size.height - pad),
      paint,
    );
    // Bottom-right
    canvas.drawPath(
      Path()
        ..moveTo(size.width - pad - len, size.height - pad)
        ..lineTo(size.width - pad, size.height - pad)
        ..lineTo(size.width - pad, size.height - pad - len),
      paint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
