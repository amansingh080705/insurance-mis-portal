import type {
  CompanyCommissionSummary,
  CompanySectorComparisonRow,
  CustomerGroup,
  DashboardKPIs,
  GlobalFilters,
  NormalizedMISRecord,
  RankingMetric,
  SectorPerformanceSummary,
} from '../types/mis';

export function getFilterOptions(records: NormalizedMISRecord[]) {
  const uniqueSorted = (vals: string[]) =>
    Array.from(new Set(vals.filter(Boolean))).sort((a, b) => a.localeCompare(b));

  return {
    locations: uniqueSorted(records.map((r) => r.location)),
    insuranceCompanies: uniqueSorted(records.map((r) => r.insuranceCompany)),
    sectors: uniqueSorted(records.map((r) => r.lineOfBusiness)),
    taskTypes: uniqueSorted(records.map((r) => r.taskType)),
    bookingMonths: uniqueSorted(records.map((r) => r.bookingMonth)),
  };
}

export function filterRecords(
  records: NormalizedMISRecord[],
  filters: GlobalFilters
): NormalizedMISRecord[] {
  const q = filters.search.trim().toLowerCase();

  return records.filter((r) => {
    if (filters.location !== 'ALL' && r.location !== filters.location) return false;
    if (filters.insuranceCompany !== 'ALL' && r.insuranceCompany !== filters.insuranceCompany)
      return false;
    if (filters.lineOfBusiness !== 'ALL' && r.lineOfBusiness !== filters.lineOfBusiness)
      return false;
    if (filters.taskType !== 'ALL' && r.taskType !== filters.taskType) return false;
    if (filters.bookingMonth !== 'ALL' && r.bookingMonth !== filters.bookingMonth) return false;

    if (filters.dateFrom && (!r.inceptionDateISO || r.inceptionDateISO < filters.dateFrom)) {
      return false;
    }
    if (filters.dateTo && (!r.inceptionDateISO || r.inceptionDateISO > filters.dateTo)) {
      return false;
    }

    if (q) {
      const haystack = [
        r.insuredName,
        r.customerId,
        r.mobile,
        r.email,
        r.policyNo,
        r.insuranceCompany,
        r.lineOfBusiness,
        r.policyName,
        r.location,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function countDistinctValidPolicies(records: NormalizedMISRecord[]): number {
  const set = new Set<string>();
  for (const r of records) {
    if (r.isValidPolicyNo) {
      set.add(r.policyNoNormalized);
    }
  }
  return set.size;
}

export function calculateDashboardKPIs(records: NormalizedMISRecord[]): DashboardKPIs {
  const policySet = new Set<string>();
  const insurerSet = new Set<string>();
  const sectorSet = new Set<string>();

  let totalPayoutAmount = 0;
  let totalNetPremium = 0;
  let totalGrossPremium = 0;
  let totalPospAmount = 0;

  for (const r of records) {
    if (r.isValidPolicyNo) policySet.add(r.policyNoNormalized);
    if (r.insuranceCompany) insurerSet.add(r.insuranceCompany);
    if (r.lineOfBusiness) sectorSet.add(r.lineOfBusiness);

    totalPayoutAmount += r.payoutAmount;
    totalNetPremium += r.netPremium;
    totalGrossPremium += r.grossPremium;
    totalPospAmount += r.pospAmount;
  }

  const distinctPolicies = policySet.size;
  return {
    distinctPolicies,
    totalRecords: records.length,
    totalPayoutAmount,
    totalInsurers: insurerSet.size,
    totalSectors: sectorSet.size,
    totalNetPremium,
    totalGrossPremium,
    totalPospAmount,
    averagePayoutPerPolicy: distinctPolicies > 0 ? totalPayoutAmount / distinctPolicies : 0,
  };
}

export function calculateCompanyCommissionSummaries(
  records: NormalizedMISRecord[]
): CompanyCommissionSummary[] {
  const map = new Map<
    string,
    {
      policies: Set<string>;
      recordCount: number;
      totalPayoutAmount: number;
      totalNetPremium: number;
      totalGrossPremium: number;
      totalPospAmount: number;
    }
  >();

  for (const r of records) {
    const key = r.insuranceCompany;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        policies: new Set<string>(),
        recordCount: 0,
        totalPayoutAmount: 0,
        totalNetPremium: 0,
        totalGrossPremium: 0,
        totalPospAmount: 0,
      };
      map.set(key, entry);
    }

    if (r.isValidPolicyNo) entry.policies.add(r.policyNoNormalized);
    entry.recordCount += 1;
    entry.totalPayoutAmount += r.payoutAmount;
    entry.totalNetPremium += r.netPremium;
    entry.totalGrossPremium += r.grossPremium;
    entry.totalPospAmount += r.pospAmount;
  }

  return Array.from(map.entries())
    .map(([insuranceCompany, agg]) => {
      const distinctPolicies = agg.policies.size;
      return {
        insuranceCompany,
        distinctPolicies,
        recordCount: agg.recordCount,
        totalPayoutAmount: agg.totalPayoutAmount,
        totalNetPremium: agg.totalNetPremium,
        totalGrossPremium: agg.totalGrossPremium,
        totalPospAmount: agg.totalPospAmount,
        averagePayoutPerPolicy: distinctPolicies > 0 ? agg.totalPayoutAmount / distinctPolicies : 0,
      };
    })
    .sort((a, b) => b.totalPayoutAmount - a.totalPayoutAmount);
}

function sortByRanking<T extends { totalPayoutAmount: number; distinctPolicies: number }>(
  items: T[],
  ranking: RankingMetric
): T[] {
  return [...items].sort((a, b) => {
    if (ranking === 'highestPolicies') {
      if (b.distinctPolicies !== a.distinctPolicies) return b.distinctPolicies - a.distinctPolicies;
      return b.totalPayoutAmount - a.totalPayoutAmount;
    }
    if (b.totalPayoutAmount !== a.totalPayoutAmount) return b.totalPayoutAmount - a.totalPayoutAmount;
    return b.distinctPolicies - a.distinctPolicies;
  });
}

export function calculatePerformanceAnalytics(
  records: NormalizedMISRecord[],
  ranking: RankingMetric
): {
  companyPerformance: CompanyCommissionSummary[];
  sectorPerformance: SectorPerformanceSummary[];
  companySectorComparison: CompanySectorComparisonRow[];
  bestSector: SectorPerformanceSummary | null;
} {
  const companyPerformance = sortByRanking(calculateCompanyCommissionSummaries(records), ranking);

  const sectorMap = new Map<
    string,
    {
      policies: Set<string>;
      recordCount: number;
      totalPayoutAmount: number;
      totalNetPremium: number;
      totalGrossPremium: number;
      totalPospAmount: number;
    }
  >();

  const matrixMap = new Map<
    string,
    {
      insuranceCompany: string;
      sector: string;
      policies: Set<string>;
      totalPayoutAmount: number;
      totalNetPremium: number;
      totalGrossPremium: number;
      totalPospAmount: number;
    }
  >();

  for (const r of records) {
    // Sector aggregation
    let sEntry = sectorMap.get(r.lineOfBusiness);
    if (!sEntry) {
      sEntry = {
        policies: new Set<string>(),
        recordCount: 0,
        totalPayoutAmount: 0,
        totalNetPremium: 0,
        totalGrossPremium: 0,
        totalPospAmount: 0,
      };
      sectorMap.set(r.lineOfBusiness, sEntry);
    }
    if (r.isValidPolicyNo) sEntry.policies.add(r.policyNoNormalized);
    sEntry.recordCount += 1;
    sEntry.totalPayoutAmount += r.payoutAmount;
    sEntry.totalNetPremium += r.netPremium;
    sEntry.totalGrossPremium += r.grossPremium;
    sEntry.totalPospAmount += r.pospAmount;

    // Company vs Sector aggregation
    const mKey = `${r.insuranceCompany}|||${r.lineOfBusiness}`;
    let mEntry = matrixMap.get(mKey);
    if (!mEntry) {
      mEntry = {
        insuranceCompany: r.insuranceCompany,
        sector: r.lineOfBusiness,
        policies: new Set<string>(),
        totalPayoutAmount: 0,
        totalNetPremium: 0,
        totalGrossPremium: 0,
        totalPospAmount: 0,
      };
      matrixMap.set(mKey, mEntry);
    }
    if (r.isValidPolicyNo) mEntry.policies.add(r.policyNoNormalized);
    mEntry.totalPayoutAmount += r.payoutAmount;
    mEntry.totalNetPremium += r.netPremium;
    mEntry.totalGrossPremium += r.grossPremium;
    mEntry.totalPospAmount += r.pospAmount;
  }

  const sectorPerformance = sortByRanking(
    Array.from(sectorMap.entries()).map(([sector, agg]) => {
      const distinctPolicies = agg.policies.size;
      return {
        sector,
        distinctPolicies,
        recordCount: agg.recordCount,
        totalPayoutAmount: agg.totalPayoutAmount,
        totalNetPremium: agg.totalNetPremium,
        totalGrossPremium: agg.totalGrossPremium,
        totalPospAmount: agg.totalPospAmount,
        averagePayoutPerPolicy: distinctPolicies > 0 ? agg.totalPayoutAmount / distinctPolicies : 0,
      };
    }),
    ranking
  );

  const companySectorComparison = sortByRanking(
    Array.from(matrixMap.values()).map((agg) => {
      const distinctPolicies = agg.policies.size;
      return {
        insuranceCompany: agg.insuranceCompany,
        sector: agg.sector,
        distinctPolicies,
        totalPayoutAmount: agg.totalPayoutAmount,
        totalNetPremium: agg.totalNetPremium,
        totalGrossPremium: agg.totalGrossPremium,
        totalPospAmount: agg.totalPospAmount,
        averagePayoutPerPolicy: distinctPolicies > 0 ? agg.totalPayoutAmount / distinctPolicies : 0,
      };
    }),
    ranking
  );

  return {
    companyPerformance,
    sectorPerformance,
    companySectorComparison,
    bestSector: sectorPerformance[0] ?? null,
  };
}

export function groupCustomers(records: NormalizedMISRecord[]): CustomerGroup[] {
  const map = new Map<string, NormalizedMISRecord[]>();

  for (const r of records) {
    const existing = map.get(r.customerGroupKey);
    if (existing) {
      existing.push(r);
    } else {
      map.set(r.customerGroupKey, [r]);
    }
  }

  const groups: CustomerGroup[] = [];
  for (const [groupKey, policies] of map.entries()) {
    const first = policies[0];
    const bestEmail = policies.find((p) => p.email)?.email ?? '';
    const bestMobile = policies.find((p) => p.mobile)?.mobile ?? '';
    const bestLocation = policies.find((p) => p.location)?.location ?? '';

    let totalNetPremium = 0;
    let totalGrossPremium = 0;
    let totalPayoutAmount = 0;
    let totalPospAmount = 0;

    for (const p of policies) {
      totalNetPremium += p.netPremium;
      totalGrossPremium += p.grossPremium;
      totalPayoutAmount += p.payoutAmount;
      totalPospAmount += p.pospAmount;
    }

    groups.push({
      groupKey,
      customerId: first.customerId,
      isZeroCustomerId: first.isZeroCustomerId,
      insuredName: first.insuredName,
      mobile: bestMobile,
      email: bestEmail,
      location: bestLocation,
      distinctPolicyCount: countDistinctValidPolicies(policies),
      totalNetPremium,
      totalGrossPremium,
      totalPayoutAmount,
      totalPospAmount,
      policies,
    });
  }

  return groups.sort((a, b) => b.totalPayoutAmount - a.totalPayoutAmount);
}

export function searchCustomers(groups: CustomerGroup[], query: string): CustomerGroup[] {
  const q = query.trim().toLowerCase();
  if (!q) return groups;

  return groups.filter((g) => {
    if (g.insuredName.toLowerCase().includes(q)) return true;
    if (g.customerId.toLowerCase().includes(q)) return true;
    if (g.mobile.toLowerCase().includes(q)) return true;
    if (g.email.toLowerCase().includes(q)) return true;

    return g.policies.some(
      (p) =>
        p.policyNo.toLowerCase().includes(q) ||
        p.rawPolicyNo.toLowerCase().includes(q) ||
        p.insuranceCompany.toLowerCase().includes(q)
    );
  });
}
