import { Text } from "react-native";
import { deviceTime, formatTimeSlot, platformNow } from "../lib/timeSlots";
import { fonts, useTheme } from "../lib/theme";

// "بتوقيتك 6:00 م", for someone whose clock differs from Gaza's. Renders
// nothing otherwise. Without a date (weekly circles) today's offset is used.
export default function LocalTime({ date, time }: { date?: string; time: string }) {
  const { colors } = useTheme();
  const local = deviceTime(date ?? platformNow().iso, time);
  if (!local) return null;
  return (
    <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.inkSoft, textAlign: "right" }}>
      بتوقيتك: {formatTimeSlot(local.hhmm)}
      {date && local.iso !== date ? ` (${local.iso})` : ""}
    </Text>
  );
}
