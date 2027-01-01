import { useCallback, useState } from "react";
import { Alert, Text, View } from "react-native";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { getMyKhatma, saveMyKhatma } from "../lib/khatma";
import { KhatmaChallenge, khatmaStatus, ramadanDay } from "../lib/ramadan";
import { platformNow } from "../lib/timeSlots";
import { fonts, useTheme } from "../lib/theme";
import { Button, Card, Chip, ChipRow, Loading, Muted, Screen, SectionTitle } from "../components/staff/ui";

const GOAL_LABELS: Record<number, string> = { 1: "ختمة", 2: "ختمتان", 3: "3 ختمات" };
const DAILY_LABELS: Record<number, string> = { 1: "جزء يوميًا", 2: "جزءان يوميًا", 3: "3 أجزاء يوميًا" };

function juzToCatchUp(n: number) {
  return n === 1 ? "جزء واحد" : n === 2 ? "جزءان" : n <= 10 ? `${n} أجزاء` : `${n} جزءًا`;
}

// The student's Ramadan: the khatma challenge, and the way to the circles.
export default function RamadanScreen() {
  const { session } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const userId = session?.user?.id;
  const [challenge, setChallenge] = useState<KhatmaChallenge | null>(null);
  const [goal, setGoal] = useState(1);
  const [editingGoal, setEditingGoal] = useState(false);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const mine = await getMyKhatma(supabase, userId);
    setChallenge(mine);
    if (mine) setGoal(mine.goal);
    setReady(true);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function save(next: KhatmaChallenge) {
    if (!userId || saving) return;
    setSaving(true);
    const ok = await saveMyKhatma(supabase, userId, next);
    setSaving(false);
    if (!ok) {
      Alert.alert("تعذّر الحفظ", "تحقق من اتصالك وحاول مرة أخرى.");
      return;
    }
    setChallenge(next);
    setEditingGoal(false);
  }

  const today = platformNow().iso;
  const status = challenge ? khatmaStatus(challenge, today) : null;

  function setJuz(juz: number, lastRead: string | null) {
    if (!challenge || !status) return;
    save({ ...challenge, juz_done: Math.min(Math.max(juz, 0), status.total), last_read_on: lastRead });
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: "رمضان" }} />
      <Screen title="رمضان" subtitle="ختمتك وحلقاتك في رمضان" onRefresh={load}>
        {!ready ? (
          <Loading />
        ) : !challenge || !status || editingGoal ? (
          <Card style={{ gap: 12 }}>
            <SectionTitle icon="book-outline">تحدّي الختمة</SectionTitle>
            <Muted>كم ختمة تنوي في رمضان؟ الختمة الواحدة جزء كل يوم.</Muted>
            <ChipRow>
              {[1, 2, 3].map((n) => (
                <Chip key={n} label={`${GOAL_LABELS[n]} · ${DAILY_LABELS[n]}`} active={goal === n} onPress={() => setGoal(n)} />
              ))}
            </ChipRow>
            <Button
              label={challenge ? "حفظ الهدف" : "ابدأ التحدّي"}
              loading={saving}
              onPress={() =>
                save({ goal, juz_done: Math.min(challenge?.juz_done ?? 0, goal * 30), last_read_on: challenge?.last_read_on ?? null })
              }
            />
          </Card>
        ) : (
          <Card style={{ gap: 12 }}>
            <SectionTitle icon="book-outline">تحدّي الختمة</SectionTitle>
            <Text style={{ fontFamily: fonts.extraBold, fontSize: 18, color: colors.ink, textAlign: "right" }}>
              {challenge.juz_done} من {status.total} جزءًا · {status.percent}%
            </Text>
            <View
              style={{ height: 12, borderRadius: 6, backgroundColor: colors.bg, overflow: "hidden", flexDirection: "row-reverse" }}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: status.percent }}
            >
              <View style={{ width: `${status.percent}%`, backgroundColor: colors.gold, borderRadius: 6 }} />
            </View>
            {status.completed ? (
              <Muted>مبارك! أتممت ختمتك. ستصلك شهادة الإتمام في قسم الشهادات بعد رمضان.</Muted>
            ) : (
              <>
                <Muted>
                  {ramadanDay(today) === 0
                    ? "يبدأ التحدّي مع أول رمضان، ويمكنك البدء قبله."
                    : status.behind > 0
                      ? `عليك ${juzToCatchUp(status.behind)} لتلحق`
                      : "أنت على الخطة"}
                </Muted>
                {status.readToday ? (
                  <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: colors.success, textAlign: "right" }}>
                    أحسنت، أتممت ورد اليوم ✓
                  </Text>
                ) : (
                  <Button
                    label="أتممت وردي اليوم"
                    icon="checkmark-circle-outline"
                    loading={saving}
                    onPress={() => setJuz(challenge.juz_done + challenge.goal, today)}
                  />
                )}
              </>
            )}
            <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 }}>
              <Button
                label="أضف جزءًا"
                variant="outline"
                small
                disabled={saving || status.completed}
                onPress={() => setJuz(challenge.juz_done + 1, challenge.last_read_on)}
              />
              <Button
                label="أنقص جزءًا"
                variant="outline"
                small
                disabled={saving || challenge.juz_done === 0}
                onPress={() => setJuz(challenge.juz_done - 1, challenge.last_read_on)}
              />
              <Button label="تغيير الهدف" variant="outline" small onPress={() => setEditingGoal(true)} />
            </View>
          </Card>
        )}

        <Card style={{ gap: 12 }}>
          <SectionTitle icon="people-outline">حلقات رمضان</SectionTitle>
          <Muted>حلقات جماعية مجانية، تقرأ فيها ويصحّح لك المعلم تلاوتك.</Muted>
          <Button
            label="عرض الحلقات"
            icon="calendar-outline"
            onPress={() => router.push({ pathname: "/(tabs)/groups", params: { season: "ramadan" } })}
          />
        </Card>
      </Screen>
    </>
  );
}
