import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Image, Modal, Pressable, RefreshControl, Text, View } from "react-native";
import { api, photoUrl, type Ticket } from "../api";
import { C, Input, Muted, Pill, TopBar, s } from "../components/ui";
import { dur, ICON, rs, tm, TL, TYPES } from "../format";
import { useApp } from "../store";

// Attendant only sees what they handled in their own shift (server filters by shift).
export default function Inside({ type }: { type?: string }) {
  const { go, toast, reset } = useApp();
  const [tab, setTab] = useState<"in" | "mine">("in");
  const [f, setF] = useState(type || "");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Ticket[]>([]);
  const [mine, setMine] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === "in") setRows(await api<Ticket[]>(`/api/inside?type=${f}&q=${encodeURIComponent(q)}`));
      else setMine(await api<Ticket[]>("/api/my-records"));
    } catch (e: any) { toast(e.message); }
    finally { setLoading(false); }
  }, [tab, f, q]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  const mineShown = useMemo(() => {
    const k = q.replace(/[^A-Z0-9-]/g, "");
    return mine.filter((r) => (!f || r.vtype === f) && (!k || r.vehicle_no.replace(/\s/g, "").includes(k) || r.token_no.includes(k)));
  }, [mine, f, q]);
  const sum = useMemo(() => {
    const ins = mine.filter((r) => r.mine_in).length;
    const outs = mine.filter((r) => r.mine_out);
    return { ins, outs: outs.length, amt: outs.reduce((a, r) => a + (r.amount || 0), 0) };
  }, [mine]);

  const thumb = (id?: number | null) => id ? (
    <Pressable onPress={() => setView(id)}>
      <Image source={{ uri: photoUrl(id) }} style={{ width: 46, height: 34, borderRadius: 6, backgroundColor: "#eee" }} />
    </Pressable>
  ) : null;

  const tabBtn = (k: "in" | "mine", label: string) => (
    <Pressable onPress={() => setTab(k)} style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center", backgroundColor: tab === k ? C.p2 : "transparent" }}>
      <Text style={{ fontWeight: "700", color: tab === k ? "#fff" : C.t }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1 }}>
      <TopBar title={tab === "in" ? `Meri shift · andar ${rows.length}` : "Meri shift ki entries"} onBack={() => reset({ name: "home" })} />
      <View style={{ padding: 16, paddingBottom: 4 }}>
        <View style={{ flexDirection: "row", backgroundColor: "#e9eef5", borderRadius: 12, padding: 4, marginBottom: 10 }}>
          {tabBtn("in", "Andar hai")}
          {tabBtn("mine", "IN / OUT history")}
        </View>
        <Input value={q} onChangeText={(v) => setQ(v.toUpperCase())} autoCapitalize="characters" placeholder="Search vehicle / token no." />
        <View style={{ flexDirection: "row", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
          {[{ key: "", label: "All" }, ...TYPES].map((t) => (
            <Pressable key={t.key} onPress={() => setF(t.key)}><Pill kind={f === t.key ? "b" : undefined} text={t.label} /></Pressable>
          ))}
        </View>
        {tab === "mine" ? (
          <View style={[s.card, { flexDirection: "row", justifyContent: "space-around", marginTop: 10, marginBottom: 0, paddingVertical: 10 }]}>
            <View style={{ alignItems: "center" }}><Text style={s.b}>{sum.ins}</Text><Muted>IN kiye</Muted></View>
            <View style={{ alignItems: "center" }}><Text style={s.b}>{sum.outs}</Text><Muted>OUT kiye</Muted></View>
            <View style={{ alignItems: "center" }}><Text style={s.b}>{rs(sum.amt)}</Text><Muted>Collection</Muted></View>
          </View>
        ) : null}
      </View>
      {tab === "in" ? (
        <FlatList
          data={rows}
          keyExtractor={(r) => String(r.id)}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
          contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
          ListEmptyComponent={!loading ? <Muted>Aapki shift me andar koi vehicle nahi hai</Muted> : null}
          renderItem={({ item: r }) => (
            <Pressable onPress={() => go({ name: "exit", ticket: r })} style={[s.card, s.row, { marginBottom: 8 }]}>
              <View style={s.ico}><MaterialCommunityIcons name={ICON[r.vtype] as any} size={22} color={C.p2} /></View>
              <View style={{ flex: 1 }}>
                <View style={s.row}>
                  <Text style={s.b}>{r.vehicle_no}</Text>
                  {(r.live?.minutes || 0) > 1440 ? <Pill kind="r" text="24 hr+" /> : null}
                </View>
                <Muted>{r.token_no} · {TL[r.vtype]} · in {tm(r.in_at)}</Muted>
              </View>
              {thumb(r.in_photo)}
              <View style={{ alignItems: "flex-end" }}>
                <Muted>{dur(r.live?.minutes)}</Muted>
                <Text style={s.b}>now {rs(r.live?.total)}</Text>
              </View>
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={mineShown}
          keyExtractor={(r) => String(r.id)}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
          contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
          ListEmptyComponent={!loading ? <Muted>Is shift me abhi koi entry nahi</Muted> : null}
          renderItem={({ item: r }) => (
            <Pressable onPress={() => r.status === "inside" ? go({ name: "exit", ticket: r }) : null} style={[s.card, s.row, { marginBottom: 8 }]}>
              <View style={s.ico}><MaterialCommunityIcons name={ICON[r.vtype] as any} size={22} color={C.p2} /></View>
              <View style={{ flex: 1 }}>
                <View style={[s.row, { flexWrap: "wrap" }]}>
                  <Text style={s.b}>{r.vehicle_no}</Text>
                  {r.mine_in ? <Pill kind="b" text="IN" /> : null}
                  {r.mine_out ? <Pill kind="g" text="OUT" /> : null}
                </View>
                <Muted>{r.token_no} · in {tm(r.in_at)}{r.out_at ? ` · out ${tm(r.out_at)}` : " · andar"}</Muted>
              </View>
              {thumb(r.out_photo || r.in_photo)}
              <View style={{ alignItems: "flex-end" }}>
                <Text style={s.b}>{r.status === "out" ? (r.amount ? rs(r.amount) : r.pay_mode || "Free") : `now ${rs(r.live?.total)}`}</Text>
                <Muted>{r.status === "out" ? r.pay_mode || "" : dur(r.live?.minutes)}</Muted>
              </View>
            </Pressable>
          )}
        />
      )}
      <Modal visible={view !== null} transparent animationType="fade" onRequestClose={() => setView(null)}>
        <Pressable onPress={() => setView(null)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,.85)", justifyContent: "center", padding: 16 }}>
          {view ? <Image source={{ uri: photoUrl(view) }} style={{ width: "100%", height: 320, borderRadius: 12 }} resizeMode="contain" /> : null}
          <Text style={{ color: "#fff", textAlign: "center", marginTop: 12 }}>Band karne ke liye tap karein</Text>
        </Pressable>
      </Modal>
    </View>
  );
}
