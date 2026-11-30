package expo.modules.plateocr

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PlateOcrModule : Module() {
  private val recognizer by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }

  override fun definition() = ModuleDefinition {
    Name("PlateOcr")

    // Returns every recognised text line in the image (file:// or content:// uri).
    AsyncFunction("recognize") { uri: String, promise: Promise ->
      val ctx = appContext.reactContext
      if (ctx == null) {
        promise.reject("E_NO_CONTEXT", "App context not ready", null)
        return@AsyncFunction
      }
      try {
        val image = InputImage.fromFilePath(ctx, Uri.parse(uri))
        recognizer.process(image)
          .addOnSuccessListener { result ->
            val lines = ArrayList<String>()
            for (block in result.textBlocks) for (line in block.lines) lines.add(line.text)
            promise.resolve(lines)
          }
          .addOnFailureListener { e -> promise.reject("E_OCR", e.message ?: "OCR failed", e) }
      } catch (e: Exception) {
        promise.reject("E_OCR", e.message ?: "OCR failed", e)
      }
    }
  }
}
