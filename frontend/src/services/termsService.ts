import AsyncStorage from '@react-native-async-storage/async-storage';

const TERMS_STORAGE_KEY = 'tashkent_custom_terms_v1';

export interface TermSection {
  number: string;
  heading: string;
  body: string;
}

export interface TermsContent {
  title: string;
  subtitle: string;
  sections: TermSection[];
}

export const DEFAULT_TERMS: TermsContent = {
  title: 'Terms & Conditions & 3-Year Lock-In Agreement',
  subtitle: 'Mandatory Covenant Between Land Admin and Buyer',
  sections: [
    {
      number: '1',
      heading: '3-Year Non-Sale Lock-In Covenant (Mandatory)',
      body: 'Upon purchasing either full ownership (100%) or any fractional percentage of a plot, a 3-Year Agreement is executed between the Land Admin and the Buyer. Under this agreement, the Buyer SHALL NOT sell, resell, transfer, gift, or assign their plot ownership share to any third party for a continuous period of three (3) years from the date of purchase.',
    },
    {
      number: '2',
      heading: 'Verified Land & Legal Documentation',
      body: 'All lands listed on MabRealities undergo verification of three mandatory documents prior to listing: (a) Ownership Record (Title Deed / RTC), (b) Encumbrance Certificate (EC), and (c) No Objection Certificate (NOC). Plots cannot be published without verified status on all three records.',
    },
    {
      number: '3',
      heading: 'Fractional & Full Ownership Area Calculation',
      body: 'Buyers may claim 100% full ownership or any available fractional percentage of a plot. The exact land area belonging to the Buyer is calculated proportionally (Owned Area = Total Plot Area × Claimed Percentage) and recorded in the 3-Year Agreement.',
    },
    {
      number: '4',
      heading: 'Full Payment & EMI Settlement Terms',
      body: 'Buyers may choose either Full Payment or an EMI plan (6, 12, 24, or 36 months). In the case of EMI, the 3-year non-sale lock-in period begins on the initial purchase date. Defaulting on EMI installments may result in administrative review under the agreement.',
    },
    {
      number: '5',
      heading: 'Post-Lock-In Transferability',
      body: 'Once the 3-year lock-in period expires, the Buyer gains full transferability rights and may sell or transfer their owned plot area subject to standard registration.',
    },
  ],
};

export const termsService = {
  async getTerms(): Promise<TermsContent> {
    const raw = await AsyncStorage.getItem(TERMS_STORAGE_KEY);
    if (!raw) return DEFAULT_TERMS;
    try {
      const parsed = JSON.parse(raw) as TermsContent;
      if (parsed && Array.isArray(parsed.sections)) return parsed;
      return DEFAULT_TERMS;
    } catch {
      return DEFAULT_TERMS;
    }
  },

  async saveTerms(content: TermsContent): Promise<void> {
    await AsyncStorage.setItem(TERMS_STORAGE_KEY, JSON.stringify(content));
  },

  async resetTerms(): Promise<TermsContent> {
    await AsyncStorage.removeItem(TERMS_STORAGE_KEY);
    return DEFAULT_TERMS;
  },
};
