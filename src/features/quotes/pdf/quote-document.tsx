import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatApr, formatDate, formatEur } from "@/lib/format";
import type { Quote } from "../types";

const colors = { brand: "#047857", muted: "#475569", border: "#cbd5e1", text: "#0f172a" };

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Inter", color: colors.text },
  brand: { fontSize: 18, fontWeight: 700, color: colors.brand },
  title: { fontSize: 14, fontWeight: 700, marginTop: 4 },
  muted: { color: colors.muted },
  section: { marginTop: 20 },
  heading: { fontSize: 12, fontWeight: 700, marginBottom: 6 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { width: "48%", borderWidth: 1, borderColor: colors.border, borderRadius: 4, padding: 8 },
  statValue: { fontSize: 13, fontWeight: 700, marginTop: 2 },
  row: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 5,
  },
  headerRow: { fontWeight: 700 },
  cell: { flex: 1 },
  amount: { flex: 1, textAlign: "right" },
  detailRow: { flexDirection: "row", marginBottom: 3 },
  detailLabel: { width: 130, color: colors.muted },
  footer: {
    position: "absolute",
    bottom: 30,
    left: 40,
    right: 40,
    fontSize: 8,
    color: colors.muted,
  },
});

/** Printable version of the quote results page. */
export function QuoteDocument({ quote }: { quote: Quote }) {
  const { input, result } = quote;
  const apr = result.offers[0]?.apr;

  return (
    <Document
      title={`GreenQuote pre-qualification ${formatDate(quote.createdAt)}`}
      author="GreenQuote"
    >
      <Page size="A4" style={styles.page}>
        <Text style={styles.brand}>GreenQuote</Text>
        <Text style={styles.title}>Solar financing pre-qualification</Text>
        <Text style={styles.muted}>
          Requested on {formatDate(quote.createdAt)} · Quote {quote.id}
        </Text>

        <View style={[styles.section, styles.stats]}>
          <Stat label="System price" value={formatEur(result.systemPrice)} />
          <Stat
            label="Risk band"
            value={`${result.riskBand}${apr ? ` (APR ${formatApr(apr)})` : ""}`}
          />
          <Stat label="Down payment" value={formatEur(input.downPayment)} />
          <Stat label="Amount financed" value={formatEur(result.principal)} />
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>Financing offers</Text>
          <View style={[styles.row, styles.headerRow]}>
            <Text style={styles.cell}>Term</Text>
            <Text style={styles.cell}>APR</Text>
            <Text style={styles.amount}>Monthly payment</Text>
          </View>
          {result.offers.map((offer) => (
            <View key={offer.termYears} style={styles.row}>
              <Text style={styles.cell}>{offer.termYears} years</Text>
              <Text style={styles.cell}>{formatApr(offer.apr)}</Text>
              <Text style={styles.amount}>{formatEur(offer.monthlyPayment)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>Request details</Text>
          <Detail label="Name" value={input.fullName} />
          <Detail label="Email" value={input.email} />
          <Detail label="Address" value={input.address} />
          <Detail label="Monthly consumption" value={`${input.monthlyConsumptionKwh} kWh`} />
          <Detail label="System size" value={`${input.systemSizeKw} kW`} />
        </View>

        <Text style={styles.footer} fixed>
          This is a pre-qualification estimate, not a loan offer. Amounts in euro; monthly payments
          are rounded to the cent.
        </Text>
      </Page>
    </Document>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}
