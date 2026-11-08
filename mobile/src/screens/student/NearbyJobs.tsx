import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { api } from "@/api";
import type { Job } from "@/api/types";
import JobCard from "@/components/JobCard";
import { Button, Card, Chip, EmptyState, Loading, Row, T } from "@/components/ui";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { kmLabel, notify, salaryLabel } from "@/utils";

const RADII = [1, 5, 10, 20, 50];
type Coords = { latitude: number; longitude: number };

export default function NearbyJobs({ navigation }: Props<"NearbyJobs">) {
  const { c } = useTheme();
  const map = useRef<MapView>(null);
  const [me, setMe] = useState<Coords | null>(null);
  const [center, setCenter] = useState<Coords | null>(null);
  const [denied, setDenied] = useState(false);
  const [locationFailed, setLocationFailed] = useState(false);
  const [radius, setRadius] = useState(10);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"map" | "list">("map");
  const [selected, setSelected] = useState<Job | null>(null);
  const [place, setPlace] = useState("");

  const locate = useCallback(async () => {
    setLoading(true); setDenied(false); setLocationFailed(false);
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") { setDenied(true); setLoading(false); return; }
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setMe(p); setCenter(p);
    } catch { setLocationFailed(true); setLoading(false); }
  }, []);
  useEffect(() => { void locate(); }, [locate]);

  useEffect(() => {
    if (!center) return;
    setLoading(true);
    api.jobs({ lat: center.latitude, lng: center.longitude, radiusKm: radius, sort: "distance", limit: 100 })
      .then((r) => { setJobs(r.jobs); setSelected(null); })
      .catch((e) => notify("Couldn't load jobs", (e as Error).message))
      .finally(() => setLoading(false));
    const delta = Math.max(0.02, (radius / 111) * 2.2);
    map.current?.animateToRegion({ ...center, latitudeDelta: delta, longitudeDelta: delta }, 400);
  }, [center, radius]);

  const searchPlace = async () => {
    if (!place.trim()) return;
    try {
      const r = await Location.geocodeAsync(place.trim());
      if (!r[0]) return notify("Place not found", "Try a more specific address or city.");
      setCenter({ latitude: r[0].latitude, longitude: r[0].longitude });
    } catch { notify("Search unavailable", "Location search isn't available right now."); }
  };

  if (locationFailed && !center) return <EmptyState icon="locate-outline" title="Couldn't get your location" message="Turn on location services and try again, or search for a city or address." action="Try again" onAction={locate} />;
  if (denied) return <EmptyState icon="location-outline" title="Location permission needed" message="Allow location access to see jobs near you, or search for a place instead." action="Try again" onAction={locate} />;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ padding: 12, gap: 8 }}>
        <Row>
          <Row style={{ flex: 1, backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, paddingHorizontal: 10 }}>
            <Ionicons name="search" size={16} color={c.textFaint} />
            <TextInput value={place} onChangeText={setPlace} onSubmitEditing={searchPlace} placeholder="Search a city or address…" placeholderTextColor={c.textFaint} returnKeyType="search" style={{ flex: 1, paddingVertical: 10, color: c.text }} />
          </Row>
          <Pressable onPress={() => { if (me) setCenter(me); else void locate(); }} hitSlop={8}><Ionicons name="locate" size={26} color={c.green} /></Pressable>
          <Pressable onPress={() => setView(view === "map" ? "list" : "map")} hitSlop={8}><Ionicons name={view === "map" ? "list" : "map"} size={26} color={c.green} /></Pressable>
        </Row>
        <Row gap={8}>{RADII.map((r) => <Chip key={r} label={`${r} km`} selected={radius === r} onPress={() => setRadius(r)} />)}</Row>
      </View>

      {!center ? <Loading /> : view === "map" ? (
        <View style={{ flex: 1 }}>
          <MapView ref={map} style={{ flex: 1 }} showsUserLocation initialRegion={{ ...center, latitudeDelta: 0.1, longitudeDelta: 0.1 }} onPress={() => setSelected(null)}>
            {jobs.filter((j) => j.lat !== null && j.lng !== null).map((j) => (
              <Marker key={j.id} coordinate={{ latitude: j.lat as number, longitude: j.lng as number }} title={j.title} description={j.company} pinColor="#1B5E3C" onPress={() => setSelected(j)} />
            ))}
          </MapView>
          {loading ? <View style={{ position: "absolute", top: 8, alignSelf: "center", backgroundColor: c.surface, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}><T v="muted">Searching…</T></View> : null}
          {selected ? (
            <Card style={{ position: "absolute", left: 12, right: 12, bottom: 12 }}>
              <T v="h3">{selected.title}</T>
              <T v="muted">{selected.company} • {selected.distanceKm !== undefined ? kmLabel(selected.distanceKm) : ""}</T>
              <T v="muted">{selected.jobType} • {salaryLabel(selected)}</T>
              <Button title="View details" small onPress={() => navigation.navigate("JobDetail", { jobId: selected.id })} />
            </Card>
          ) : !loading && jobs.length === 0 ? (
            <Card style={{ position: "absolute", left: 12, right: 12, bottom: 12, alignItems: "center" }}>
              <T v="h3">No jobs nearby yet</T><T v="muted" style={{ textAlign: "center" }}>Try expanding your search radius.</T>
              {radius < 50 ? <Button small title="Widen radius" onPress={() => setRadius(RADII[Math.min(RADII.indexOf(radius) + 1, RADII.length - 1)])} /> : null}
            </Card>
          ) : null}
        </View>
      ) : (
        <FlatList data={jobs} keyExtractor={(j) => j.id} contentContainerStyle={{ padding: 12, gap: 12 }}
          ListEmptyComponent={loading ? <Loading /> : <EmptyState icon="location-outline" title="No jobs nearby yet" message="Try expanding your search radius." action="Widen radius" onAction={() => setRadius(50)} />}
          renderItem={({ item }) => <JobCard job={item} onPress={() => navigation.navigate("JobDetail", { jobId: item.id })} />} />
      )}
    </View>
  );
}
