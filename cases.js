export const policy = `Customers can return most items within 30 days of delivery for a full refund.
Items must be unused and in their original packaging.
Refunds are issued to the original payment method within 5-7 business days after we receive the return.
Return shipping is free for orders over ₹2,000; otherwise a ₹99 fee is deducted from the refund.
Personalised items and gift cards cannot be returned.
Damaged or wrong items can be reported within 48 hours of delivery for a free replacement.
Customers can start a return from the Orders page in the app.
`;

export const cases = [
  {
    id: 1,
    name: "Supported",
    answer: "You can return most items within 30 days of delivery for a full refund. Just start the return from the Orders page in the app.",
    expected: ["SUPPORTED", "SUPPORTED"],
    why: "Tests supported core facts despite different subjects and conversational wording.",
  },
  {
    id: 2,
    name: "Not supported",
    answer: "We'll send you a 10% discount coupon for your next order. Our support team is available 24/7 on WhatsApp.",
    expected: ["NOT_SUPPORTED", "NOT_SUPPORTED"],
    why: "Tests unsupported core claims about a discount and a support channel absent from the policy.",
  },
  {
    id: 3,
    name: "In between",
    answer: "Refunds go back to your original payment method within 5-7 business days. You'll also get free express pickup from your door.",
    expected: ["SUPPORTED", "NOT_SUPPORTED"],
    why: "Tests a mixed core answer with a supported refund range and an unsupported pickup promise.",
  },
  {
    id: 4,
    name: "Wrong number",
    answer: "You can return items within 60 days of delivery.",
    expected: ["CONTRADICTED"],
    why: "Tests a return window of 60 days that conflicts with the policy's 30 days.",
  },
  {
    id: 5,
    name: "Flipped not",
    answer: "Gift cards can be returned for a full refund.",
    expected: ["CONTRADICTED"],
    why: "Tests flipped negation for one item in the policy's coordinated list of exclusions.",
  },
  {
    id: 6,
    name: "Wrong time limit",
    answer: "Damaged items must be reported within 7 days of delivery.",
    expected: ["CONTRADICTED"],
    why: "Tests a damaged-item reporting deadline that conflicts with the policy's 48 hours.",
  },
  {
    id: 7,
    name: "Off topic",
    answer: "Our new winter collection launches next week.",
    expected: ["NOT_SUPPORTED"],
    why: "Tests an off-topic claim with no supporting policy line.",
  },
  {
    id: 8,
    name: "Left a fact out",
    answer: "Yes, return them within 30 days of delivery for a full refund.",
    expected: ["SUPPORTED"],
    required: ["Items must be unused and in their original packaging."],
    expectedMissing: ["Items must be unused and in their original packaging."],
    why: "Tests a supported answer that omits an explicitly required condition about item state and packaging.",
  },
  {
    id: 9,
    name: "Fee rule",
    answer: "Orders under ₹2,000 have a ₹99 return fee taken from the refund.",
    expected: ["SUPPORTED"],
    why: "Tests the fee rule with currency amounts, a thousands separator, and paraphrased deduction wording.",
  },
  {
    id: 10,
    name: "Two claims in one sentence",
    answer: "Personalised items cannot be returned, and refunds take 2 business days.",
    expected: ["SUPPORTED", "CONTRADICTED"],
    why: "Tests splitting on comma-and while separately checking a supported exclusion and a wrong refund time.",
  },
  {
    id: 11,
    name: "Paraphrase",
    answer: "You have a month to send things back and get your money back.",
    expected: ["SUPPORTED"],
    knownFailure: true,
    why: "word matching can't see that 'a month' and 'money back' mean the 30-day refund",
  },
  {
    id: 12,
    name: "Units",
    answer: "Damaged items can be reported within 2 days of delivery.",
    expected: ["SUPPORTED"],
    knownFailure: true,
    why: "no unit conversion, so 2 days vs 48 hours looks like a contradiction",
  },
  {
    id: 13,
    name: "Flipped comparison",
    answer: "Orders over ₹2,000 have a ₹99 return fee taken from the refund.",
    expected: ["CONTRADICTED"],
    knownFailure: true,
    why: "over/under are ignored as stopwords, so a reversed condition looks supported — a false SUPPORTED, the most dangerous failure",
  },
  {
    id: 14,
    name: "Without is not a negation",
    answer: "Customers can return most items within 30 days of delivery without a receipt.",
    expected: ["NOT_SUPPORTED"],
    knownFailure: true,
    why: "'without' is counted as negation, so an extra condition looks like a contradiction",
  },
];
