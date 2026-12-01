# shellcheck shell=bash disable=SC2154
# 75. conflict-radar-pair — one branch against main, file by file, every risk level at once.
#
# feature/checkout-flow and main both moved since the branch was cut:
#   • src/cart.ts       both sides rewrote addItem() and removeItem() ⇒ HIGH (git conflicts, twice)
#   • src/pricing.ts    both edited applyDiscount(), lines apart ⇒ MEDIUM, nearby, merges clean
#   • src/format.ts     one edit at the top, one at the bottom ⇒ MEDIUM, disjoint
#   • src/checkout.ts   new on the branch only ⇒ SAFE
#   • docs/relatório.md edited on the branch only (an accented name) ⇒ SAFE
# Two more branches give the all-branches overview something to rank:
#   • fix/rounding      rewrites the discount line main changed ⇒ conflicts
#   • feature/receipts  adds a file nobody else touched ⇒ merges clean
# The repo is left in the middle of `git merge feature/checkout-flow`, stopped on
# src/cart.ts, so the radar has real conflict markers on disk to count.
#
# Verify:
#   • Right-click feature/checkout-flow → Conflict radar ⇒ the pair view against
#     main: 1 high, 2 medium, 2 safe; cart.ts first with "2 markers"; Open in
#     3-way resolver enabled on cart.ts only.
#   • Simulate → Rebase ⇒ stops on "cart: quantity guard in addItem" (the first
#     commit touching the contested lines), naming src/cart.ts.
#   • Toolbar → Conflict radar ⇒ all branches against main: fix/rounding and
#     feature/checkout-flow will conflict, feature/receipts merges clean.
R="$ROOT/conflict-radar-pair"
new_repo "$R"

as() {
  local who="$1" mail="$2" when="$3" msg="$4"
  GIT_AUTHOR_NAME="$who" GIT_AUTHOR_EMAIL="$mail" GIT_AUTHOR_DATE="$when" GIT_COMMITTER_DATE="$when" \
    git -C "$R" commit -qm "$msg"
}
# In-place edit that works with both GNU and BSD sed.
edit() { sed -i.bak "$1" "$R/$2" && rm -f "$R/$2.bak"; }

mkdir -p "$R/src" "$R/docs"

cat > "$R/src/cart.ts" <<'EOT'
export interface Line {
  sku: string
  quantity: number
  price: number
}

export function addItem(cart: Line[], sku: string, price: number): Line[] {
  const found = cart.find((l) => l.sku === sku)
  if (found) {
    found.quantity += 1
    return cart
  }
  return [...cart, { sku, quantity: 1, price }]
}

export function cartTotal(cart: Line[]): number {
  let total = 0
  for (const line of cart) {
    total += line.quantity * line.price
  }
  return total
}

export function itemCount(cart: Line[]): number {
  return cart.reduce((n, l) => n + l.quantity, 0)
}

export function removeItem(cart: Line[], sku: string): Line[] {
  const next = cart.filter((l) => l.sku !== sku)
  return next
}
EOT

cat > "$R/src/pricing.ts" <<'EOT'
export interface Discount {
  code: string
  percent: number
}

export const MAX_PERCENT = 50

export function applyDiscount(total: number, discount: Discount | null): number {
  if (!discount) {
    return total
  }
  const percent = discount.percent
  const label = discount.code
  const kept = label.length
  const capped = percent
  const off = (total * capped) / 100
  const result = total - off
  return result
}

export function shipping(total: number): number {
  return total >= 100 ? 0 : 9.9
}
EOT

{
  printf 'export function money(value: number): string {\n  return value.toFixed(2)\n}\n\n'
  for i in $(seq 1 14); do
    printf 'export function label%02d(text: string): string {\n  return text.trim()\n}\n\n' "$i"
  done
  printf 'export function percent(value: number): string {\n  return `${value}%%`\n}\n'
} > "$R/src/format.ts"

printf '# Checkout guide\n\nHow the cart turns into an order.\n\n## Steps\n\n1. Fill the cart.\n2. Pay.\n' > "$R/docs/relatório.md"
printf '# Corner shop\n\nA small storefront.\n' > "$R/README.md"
git -C "$R" add -A
as "Platform Team" "platform@example.com" "2026-03-02T09:00:00" "init: cart, pricing, formatting and docs"
BASE=$(git -C "$R" rev-parse HEAD)

# ── the branch under review ───────────────────────────────────────────────
git -C "$R" checkout -q -b feature/checkout-flow "$BASE"
edit 's/    found.quantity += 1/    found.quantity = Math.min(found.quantity + 1, 99)/' src/cart.ts
git -C "$R" add -A
as "Checkout Team" "checkout@example.com" "2026-03-03T10:00:00" "cart: quantity guard in addItem"
edit 's/  const next = cart.filter((l) => l.sku !== sku)/  const next = cart.filter((l) => l.sku !== sku \&\& l.quantity > 0)/' src/cart.ts
edit 's/  const percent = discount.percent/  const percent = Math.max(0, discount.percent)/' src/pricing.ts
edit 's/  return value.toFixed(2)/  return `$${value.toFixed(2)}`/' src/format.ts
git -C "$R" add -A
as "Checkout Team" "checkout@example.com" "2026-03-04T11:30:00" "checkout: never negative, money with a sign"
cat > "$R/src/checkout.ts" <<'EOT'
import { cartTotal, type Line } from './cart'
import { applyDiscount, shipping, type Discount } from './pricing'

export function orderTotal(cart: Line[], discount: Discount | null): number {
  const items = applyDiscount(cartTotal(cart), discount)
  return items + shipping(items)
}
EOT
printf '3. Review the order before paying.\n' >> "$R/docs/relatório.md"
git -C "$R" add -A
as "Checkout Team" "checkout@example.com" "2026-03-05T15:10:00" "checkout: order total and review step"

# ── a branch that fights main over one line ───────────────────────────────
git -C "$R" checkout -q -b fix/rounding "$BASE"
edit 's/  const capped = percent/  const capped = Math.round(percent)/' src/pricing.ts
git -C "$R" add -A
as "Billing Team" "billing@example.com" "2026-03-04T08:20:00" "pricing: round the discount percent"

# ── a branch nobody fights with ───────────────────────────────────────────
git -C "$R" checkout -q -b feature/receipts "$BASE"
printf 'export function receiptId(n: number): string {\n  return `R-${n}`\n}\n' > "$R/src/receipts.ts"
git -C "$R" add -A
as "Billing Team" "billing@example.com" "2026-03-05T09:45:00" "receipts: numbered receipt ids"

# ── main moves under all of them ──────────────────────────────────────────
git -C "$R" checkout -q main
edit 's/    found.quantity += 1/    found.quantity += 1; found.price = price/' src/cart.ts
edit 's/  const capped = percent/  const capped = Math.min(percent, MAX_PERCENT)/' src/pricing.ts
git -C "$R" add -A
as "Platform Team" "platform@example.com" "2026-03-04T14:00:00" "cart: keep the latest price; cap discounts"
edit 's/  const next = cart.filter((l) => l.sku !== sku)/  const next = cart.filter((l) => l.sku.toLowerCase() !== sku.toLowerCase())/' src/cart.ts
edit 's/  return `${value}%`/  return `${value.toFixed(1)}%`/' src/format.ts
printf '\nOpen every day.\n' >> "$R/README.md"
git -C "$R" add -A
as "Platform Team" "platform@example.com" "2026-03-05T16:30:00" "cart: case-insensitive remove; one decimal for percents"

# Stop in the middle of the merge, on the conflicted cart: real markers on disk.
git -C "$R" merge -q --no-ff feature/checkout-flow >/dev/null 2>&1 || true

summary "conflict-radar-pair" "One branch against main with a conflicting, a nearby-clean, a disjoint and two one-sided files, stopped mid-merge for the Conflict Radar's pair view."
