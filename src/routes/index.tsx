import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, Armchair, Building2, Crown, Leaf, Radio, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { normalizeNickname, type RestaurantZone } from "@/lib/restaurant-table-api";

type RestaurantTable = Tables<"restaurant_tables">;

const TABLES_QUERY_KEY = ["restaurant-tables"] as const;

const tableQueryOptions = queryOptions({
  queryKey: TABLES_QUERY_KEY,
  staleTime: 5_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("restaurant_tables")
      .select("*")
      .order("zone")
      .order("table_number");

    if (error) throw error;
    return data;
  },
});

const ZONES: {
  id: RestaurantZone;
  label: string;
  description: string;
  Icon: typeof Building2;
}[] = [
  { id: "indoor", label: "ห้องแอร์", description: "บรรยากาศสบาย เย็นตลอดวัน", Icon: Building2 },
  { id: "outdoor", label: "สวนด้านนอก", description: "นั่งรับลมท่ามกลางต้นไม้", Icon: Leaf },
  { id: "vip", label: "ห้องส่วนตัว", description: "พื้นที่พิเศษสำหรับคนสำคัญ", Icon: Crown },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "เรือนอุ่นใจ | จองโต๊ะร้านอาหาร" },
      {
        name: "description",
        content: "เลือกโซนและจองโต๊ะที่เรือนอุ่นใจ พร้อมดูสถานะโต๊ะล่าสุดได้ทันที",
      },
      { property: "og:title", content: "เรือนอุ่นใจ | จองโต๊ะร้านอาหาร" },
      {
        property: "og:description",
        content: "เลือกโซนและจองโต๊ะที่เรือนอุ่นใจ พร้อมดูสถานะโต๊ะล่าสุดได้ทันที",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(tableQueryOptions),
  component: RestaurantBooking,
});

function RestaurantBooking() {
  const queryClient = useQueryClient();
  const { data: tables = [], isLoading, isError, refetch } = useQuery(tableQueryOptions);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedTable, setSelectedTable] = useState<RestaurantTable | null>(null);
  const [nickname, setNickname] = useState("");
  const [guestCount, setGuestCount] = useState(2);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const availableCount = tables.filter((table) => table.status === "available").length;

  useEffect(() => {
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: TABLES_QUERY_KEY });
      }, 120);
    };

    const channel = supabase
      .channel(`restaurant-tables-${Date.now()}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "restaurant_tables" },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "restaurant_tables" },
        scheduleRefresh,
      )
      .subscribe();

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const openTable = (table: RestaurantTable) => {
    setSelectedTable(table);
    setNickname("");
    setGuestCount(Math.min(2, table.capacity));
    setFormError("");
    setDialogOpen(true);
  };

  const handleBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTable) return;

    const cleanNickname = normalizeNickname(nickname);
    if (!cleanNickname) {
      setFormError("กรุณากรอกชื่อเล่นไม่เกิน 40 ตัวอักษร");
      return;
    }
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > selectedTable.capacity) {
      setFormError("จำนวนลูกค้าต้องไม่เกินความจุของโต๊ะ");
      return;
    }

    setSaving(true);
    setFormError("");
    const { error } = await supabase.rpc("reserve_restaurant_table", {
      p_zone: selectedTable.zone,
      p_table_number: selectedTable.table_number,
      p_nickname: cleanNickname,
      p_guest_count: guestCount,
    });
    setSaving(false);

    if (error) {
      setFormError(
        error.message.includes("มีผู้จอง") || error.message.includes("ไม่พบโต๊ะ")
          ? "โต๊ะนี้มีลูกค้าจองแล้ว"
          : error.message.includes("ความจุ")
            ? "จำนวนลูกค้าเกินความจุของโต๊ะ"
            : "จองโต๊ะไม่สำเร็จ กรุณาลองอีกครั้ง",
      );
      return;
    }

    setDialogOpen(false);
    await queryClient.invalidateQueries({ queryKey: TABLES_QUERY_KEY });
  };

  const handleRelease = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTable) return;

    const cleanNickname = normalizeNickname(nickname);
    if (!cleanNickname) {
      setFormError("กรุณากรอกชื่อเล่นของผู้จอง");
      return;
    }

    setSaving(true);
    setFormError("");
    const { error } = await supabase.rpc("cancel_restaurant_table", {
      p_zone: selectedTable.zone,
      p_table_number: selectedTable.table_number,
      p_nickname: cleanNickname,
    });
    setSaving(false);

    if (error) {
      setFormError("ไม่สามารถคืนโต๊ะได้ ชื่อเล่นไม่ตรงกับผู้จอง");
      return;
    }

    setDialogOpen(false);
    await queryClient.invalidateQueries({ queryKey: TABLES_QUERY_KEY });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex min-h-20 max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-foreground/10">
              <Armchair className="size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-primary-foreground/75">ร้านอาหาร</p>
              <h1 className="truncate text-xl font-semibold sm:text-2xl">เรือนอุ่นใจ</h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-full border border-primary-foreground/20 px-3 py-1.5 text-xs font-medium sm:text-sm">
            <Radio className="size-4" aria-hidden="true" />
            <span>สด</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <section className="flex flex-col justify-between gap-5 border-b border-border py-7 sm:flex-row sm:items-end sm:py-9">
          <div>
            <p className="text-sm font-medium text-muted-foreground">โต๊ะว่างตอนนี้</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-5xl font-semibold leading-none text-primary sm:text-6xl">
                {isLoading ? "—" : availableCount}
              </span>
              <span className="text-base text-muted-foreground">โต๊ะ จาก 18 โต๊ะ</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-available" /> ว่าง
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-reserved" /> จองแล้ว
            </span>
            <span className="inline-flex items-center gap-2">
              <Users className="size-4" aria-hidden="true" /> จำนวนที่นั่ง
            </span>
          </div>
        </section>

        {isError ? (
          <div className="mt-6 flex flex-col gap-3 border-l-2 border-destructive bg-muted px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm text-foreground" role="alert">
              <AlertCircle className="size-4 text-destructive" aria-hidden="true" />
              โหลดสถานะโต๊ะไม่สำเร็จ
            </p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              ลองอีกครั้ง
            </Button>
          </div>
        ) : null}

        <Tabs defaultValue="indoor" className="pt-6 sm:pt-8">
          <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">เลือกพื้นที่</p>
              <h2 className="mt-1 text-xl font-semibold">โซนที่นั่ง</h2>
            </div>
            <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-md bg-secondary p-1 sm:w-auto">
              {ZONES.map(({ id, label, Icon }) => {
                const zoneAvailable = tables.filter(
                  (table) => table.zone === id && table.status === "available",
                ).length;

                return (
                  <TabsTrigger
                    key={id}
                    value={id}
                    className="min-w-0 gap-1.5 rounded-sm px-2 py-2 text-xs data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm sm:gap-2 sm:px-4 sm:text-sm"
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {isLoading ? "—" : zoneAvailable}
                    </span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>

          {ZONES.map(({ id, label, description, Icon }) => {
            const zoneTables = tables.filter((table) => table.zone === id);

            return (
              <TabsContent key={id} value={id} className="mt-6 focus-visible:outline-none">
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-semibold">{label}</h3>
                    <p className="text-sm text-muted-foreground">{description}</p>
                  </div>
                </div>

                {isLoading ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4" aria-label="กำลังโหลดโต๊ะ">
                    {Array.from({ length: 6 }, (_, index) => (
                      <div
                        key={index}
                        className="min-h-32 animate-pulse rounded-md border border-border bg-muted"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                    {zoneTables.map((table) => {
                      const isAvailable = table.status === "available";
                      const accessibleName = isAvailable
                        ? `จองโต๊ะ ${table.table_number} ว่าง ${table.capacity} ที่นั่ง`
                        : `ดูการจองโต๊ะ ${table.table_number} ผู้จอง ${table.reservation_name ?? ""} ${table.guest_count ?? 0} คน`;

                      return (
                        <Button
                          key={table.id}
                          type="button"
                          variant="ghost"
                          aria-label={accessibleName}
                          onClick={() => openTable(table)}
                          className={`group flex min-h-32 h-full w-full flex-col items-stretch justify-between gap-3 rounded-md border p-4 text-left shadow-none transition-colors sm:min-h-36 sm:p-5 ${
                            isAvailable
                              ? "border-available/35 bg-available-soft text-available-foreground hover:border-available hover:bg-available-soft"
                              : "border-reserved/35 bg-reserved-soft text-reserved-foreground hover:border-reserved hover:bg-reserved-soft"
                          }`}
                        >
                          <span className="flex w-full items-start justify-between gap-2">
                            <span className="text-lg font-semibold">โต๊ะ {table.table_number}</span>
                            <span
                              className={`rounded-sm px-2 py-1 text-xs font-medium ${
                                isAvailable ? "bg-available/10" : "bg-reserved/10"
                              }`}
                            >
                              {isAvailable ? "ว่าง" : "จองแล้ว"}
                            </span>
                          </span>
                          {isAvailable ? (
                            <span className="flex w-full items-center gap-2 text-sm">
                              <Users className="size-4 shrink-0" aria-hidden="true" />
                              {table.capacity} ที่นั่ง
                            </span>
                          ) : (
                            <span className="flex w-full flex-col items-start gap-1">
                              <span className="max-w-full truncate text-sm font-semibold">
                                {table.reservation_name}
                              </span>
                              <span className="text-sm">
                                {table.guest_count} คน · ความจุ {table.capacity}
                              </span>
                            </span>
                          )}
                        </Button>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
      </main>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setFormError("");
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] gap-5 rounded-md sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {selectedTable?.status === "available" ? "จอง" : "คืน"}โต๊ะ {selectedTable?.table_number}
            </DialogTitle>
            <DialogDescription>
              {selectedTable?.status === "available"
                ? `เลือกจำนวนลูกค้าไม่เกิน ${selectedTable.capacity} คน`
                : `โต๊ะนี้จองโดย ${selectedTable?.reservation_name ?? ""} · ${selectedTable?.guest_count ?? 0} คน`}
            </DialogDescription>
          </DialogHeader>

          {selectedTable?.status === "available" ? (
            <form onSubmit={handleBooking} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="booking-nickname">ชื่อเล่น</Label>
                <Input
                  id="booking-nickname"
                  autoComplete="nickname"
                  maxLength={40}
                  placeholder="เช่น มะลิ"
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="booking-guests">จำนวนลูกค้า</Label>
                <div className="relative">
                  <Input
                    id="booking-guests"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={selectedTable.capacity}
                    step={1}
                    value={guestCount}
                    onChange={(event) => setGuestCount(Number(event.target.value))}
                    required
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
                    คน
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">สูงสุด {selectedTable.capacity} คน</p>
              </div>
              {formError ? <p className="text-sm text-destructive" role="alert">{formError}</p> : null}
              <DialogFooter className="pt-1">
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? "กำลังจอง…" : "ยืนยันการจอง"}
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <form onSubmit={handleRelease} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="release-nickname">ชื่อเล่นผู้จอง</Label>
                <Input
                  id="release-nickname"
                  autoComplete="nickname"
                  maxLength={40}
                  placeholder="กรอกชื่อเล่นให้ตรงกับผู้จอง"
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  required
                />
              </div>
              {formError ? <p className="text-sm text-destructive" role="alert">{formError}</p> : null}
              <DialogFooter className="pt-1">
                <Button type="submit" variant="destructive" className="w-full" disabled={saving}>
                  {saving ? "กำลังคืนโต๊ะ…" : "ยืนยันคืนโต๊ะ"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}