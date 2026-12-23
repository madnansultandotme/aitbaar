package digital.zeppelinlabs.aitbaar.util

import android.content.Context
import android.content.Intent
import android.graphics.*
import android.graphics.pdf.PdfDocument
import android.net.Uri
import androidx.core.content.FileProvider
import androidx.core.content.res.ResourcesCompat
import digital.zeppelinlabs.aitbaar.R
import digital.zeppelinlabs.aitbaar.data.local.*
import digital.zeppelinlabs.aitbaar.domain.*
import java.io.File
import java.io.FileOutputStream

object CertificateRenderer {
    fun loadBackgroundBitmap(context: Context, template: CertificateTemplateEntity): Bitmap {
        if (template.backgroundPreset == "custom_uri" && !template.imageUri.isNullOrBlank()) {
            runCatching {
                context.contentResolver.openInputStream(Uri.parse(template.imageUri))?.use { stream ->
                    BitmapFactory.decodeStream(stream)?.let { return it }
                }
            }
        }
        val resId = when (template.backgroundPreset) {
            "modern" -> R.drawable.img_cert_modern
            else -> R.drawable.img_cert_classic
        }
        return BitmapFactory.decodeResource(context.resources, resId)
    }

    private fun resolveTypeface(context: Context, family: String, bold: Boolean): Typeface {
        val resId = when (family) {
            "Montserrat" -> R.font.montserrat
            "Poppins" -> R.font.poppins
            "Roboto" -> R.font.roboto
            else -> R.font.inter
        }
        val base = runCatching { ResourcesCompat.getFont(context, resId) }.getOrNull() ?: Typeface.SANS_SERIF
        return if (bold) Typeface.create(base, Typeface.BOLD) else Typeface.create(base, Typeface.NORMAL)
    }

    fun renderBitmap(
        context: Context,
        template: CertificateTemplateEntity,
        config: TemplateConfig,
        participantName: String,
        eventName: String,
        eventDate: String,
        certificateId: String,
        organization: String?,
        dayLabel: String?,
        attendanceSummary: String?,
        verifyUrl: String = AitbaarConfig.verifyUrl(certificateId)
    ): Bitmap {
        val targetW = 1600
        val targetH = 1131
        val output = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(output)
        val bg = loadBackgroundBitmap(context, template)
        canvas.drawBitmap(bg, null, RectF(0f, 0f, targetW.toFloat(), targetH.toFloat()), Paint(Paint.FILTER_BITMAP_FLAG))

        val values = mapOf(
            "participantName" to participantName,
            "eventName" to eventName,
            "eventDate" to eventDate,
            "certificateId" to certificateId,
            "organization" to organization.orEmpty(),
            "dayLabel" to dayLabel.orEmpty(),
            "attendanceSummary" to attendanceSummary.orEmpty()
        )

        config.fields.forEach { field ->
            val text = values[field.type].orEmpty()
            if (text.isBlank()) return@forEach

            val boxLeft = field.xFraction * targetW
            val boxTop = field.yFraction * targetH
            val boxWidth = field.widthFraction * targetW
            val boxHeight = field.heightFraction * targetH

            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = runCatching { Color.parseColor(field.colorHex) }.getOrDefault(Color.rgb(17, 24, 39))
                typeface = resolveTypeface(context, field.fontFamily, field.bold)
                textSize = field.fontSizeSp * 2.0f
                textAlign = when (field.align) {
                    "left" -> Paint.Align.LEFT
                    "right" -> Paint.Align.RIGHT
                    else -> Paint.Align.CENTER
                }
            }

            if (field.autoFit) {
                while (paint.textSize > 16f && paint.measureText(text) > boxWidth * 0.96f) {
                    paint.textSize -= 2f
                }
            }

            val anchorX = when (field.align) {
                "left" -> boxLeft
                "right" -> boxLeft + boxWidth
                else -> boxLeft + boxWidth / 2f
            }
            val fm = paint.fontMetrics
            val baselineY = boxTop + (boxHeight / 2f) - ((fm.descent + fm.ascent) / 2f)
            canvas.drawText(text, anchorX, baselineY, paint)
        }

        if (config.qr.enabled) {
            val qrSize = (minOf(targetW, targetH) * config.qr.sizeFraction).toInt().coerceAtLeast(100)
            val qrLeft = config.qr.xFraction * targetW
            val qrTop = config.qr.yFraction * targetH
            val qrBitmap = QrGenerator.generate(verifyUrl, qrSize)
            val framePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                style = Paint.Style.FILL
            }
            val pad = 8f
            canvas.drawRoundRect(
                RectF(qrLeft - pad, qrTop - pad, qrLeft + qrSize + pad, qrTop + qrSize + pad),
                10f, 10f, framePaint
            )
            canvas.drawBitmap(qrBitmap, qrLeft, qrTop, null)
        }
        return output
    }

    fun exportAndSharePdf(
        context: Context,
        bitmap: Bitmap,
        certificateId: String
    ): Result<Uri> = runCatching {
        val dir = File(context.cacheDir, "certificates").apply { mkdirs() }
        val file = File(dir, "$certificateId.pdf")
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(bitmap.width, bitmap.height, 1).create()
        val page = doc.startPage(pageInfo)
        page.canvas.drawBitmap(bitmap, 0f, 0f, null)
        doc.finishPage(page)
        FileOutputStream(file).use { doc.writeTo(it) }
        doc.close()

        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = "application/pdf"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, "Aitbaar Certificate — $certificateId")
            putExtra(Intent.EXTRA_TEXT, "Verified Aitbaar certificate: $certificateId")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(shareIntent, "Share Certificate PDF"))
        uri
    }

    fun exportAndShareCsv(
        context: Context,
        fileName: String,
        csvContent: String
    ): Result<Uri> = runCatching {
        val dir = File(context.cacheDir, "exports").apply { mkdirs() }
        val file = File(dir, fileName)
        file.writeText(csvContent, Charsets.UTF_8)
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/csv"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, fileName)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(shareIntent, "Export CSV"))
        uri
    }
}
