// Number-plate photo: take from camera or pick from gallery, read the number on-device (ML Kit),
// and keep a small compressed JPEG to upload with the IN / OUT record.
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import PlateOcr from "../../modules/plate-ocr";
import { findPlate } from "../plate";
import { C, s } from "./ui";

export type Photo = { uri: string; base64: string };

/** Opens camera or gallery, returns the compressed photo and the plate number read from it (if any). */
export async function capturePlate(from: "camera" | "gallery"): Promise<{ photo: Photo; plate: string | null } | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9, allowsEditing: false, exif: false };
  if (from === "camera") {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new Error("Camera permission chahiye");
  }
  const r = from === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];

  let plate: string | null = null;
  try { if (PlateOcr) plate = findPlate(await PlateOcr.recognize(a.uri)); } catch { plate = null; }

  const ctx = ImageManipulator.manipulate(a.uri);
  if ((a.width || 0) > 900) ctx.resize({ width: 900 });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: 0.55, format: SaveFormat.JPEG, base64: true });
  return { photo: { uri: out.uri, base64: out.base64 || "" }, plate };
}

export function PlateCapture({ photo, onChange, onPlate, title = "Number plate photo" }: {
  photo: Photo | null;
  onChange: (p: Photo | null) => void;
  onPlate?: (plate: string) => void;
  title?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const take = async (from: "camera" | "gallery") => {
    setBusy(true); setMsg("");
    try {
      const r = await capturePlate(from);
      if (!r) return;
      onChange(r.photo);
      if (r.plate) { onPlate?.(r.plate); setMsg(`Number padha: ${r.plate} — check kar lein`); }
      else setMsg(PlateOcr ? "Number saaf nahi padha — khud type karein" : "Photo save hogi — number khud type karein");
    } catch (e: any) { setMsg(e?.message || "Photo nahi mili"); }
    finally { setBusy(false); }
  };

  const btn = (icon: string, label: string, from: "camera" | "gallery") => (
    <Pressable onPress={() => take(from)} disabled={busy}
      style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 12, borderWidth: 1.5, borderColor: C.p2, backgroundColor: "#fff" }}>
      <MaterialCommunityIcons name={icon as any} size={20} color={C.p2} />
      <Text style={{ color: C.p2, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ marginTop: 4, marginBottom: 6 }}>
      <Text style={s.label}>{title}</Text>
      {photo ? (
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          <Image source={{ uri: photo.uri }} style={{ width: 120, height: 80, borderRadius: 10, backgroundColor: "#eee" }} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>{btn("camera-retake", "Dobara", "camera")}</View>
            <Pressable onPress={() => { onChange(null); setMsg(""); }} style={{ alignSelf: "flex-start" }}>
              <Text style={{ color: C.r, fontWeight: "700" }}>Photo hatao</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {btn("camera", "Camera", "camera")}
          {btn("image", "Gallery", "gallery")}
        </View>
      )}
      {busy ? (
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center", marginTop: 8 }}>
          <ActivityIndicator color={C.p2} /><Text style={s.muted}>Number padh rahe hain…</Text>
        </View>
      ) : msg ? <Text style={[s.muted, { marginTop: 6 }]}>{msg}</Text> : null}
    </View>
  );
}
