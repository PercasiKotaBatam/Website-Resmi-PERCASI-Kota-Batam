import { Edit3, RotateCcw, Search, Trash2, UserPlus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ArbiterTitleCode,
  Athlete,
  AthleteCategoryGroup,
  AthleteGenderFilter,
  AthleteSubCategory,
  BatamDistrict,
  CoachTitleCode,
  KepriCity,
  MemberDirectoryTab,
  TitleCode,
} from '../types/chess';
import {
  ARBITER_TITLE_OPTIONS,
  CATEGORY_GROUP_OPTIONS,
  CITY_OPTIONS,
  COACH_TITLE_OPTIONS,
  DISTRICT_OPTIONS,
  GENDER_OPTIONS,
  JUNIOR_SUBCATEGORY_OPTIONS,
  MEMBER_DIRECTORY_TABS,
  TITLE_OPTIONS,
  VETERAN_SUBCATEGORY_OPTIONS,
  calculateAthleteAge,
  filterAthletes,
  formatAthleteBirthDisplay,
  formatAthleteCategoryLabel,
  formatAthleteLocation,
  getAthleteCity,
  resolveAthleteCommitteeRole,
} from '../utils/portalLogic';
import { AthleteAvatar } from './AthleteAvatar';
import { TitleBadge } from './TitleBadge';

interface MembersViewProps {
  athletes: Athlete[];
  isAdminMode: boolean;
  onSelectAthlete: (athlete: Athlete) => void;
  onAddMember: () => void;
  onEditMember: (athlete: Athlete) => void;
  onDeleteMember?: (athlete: Athlete) => void;
}

export function MembersView({
  athletes,
  isAdminMode,
  onSelectAthlete,
  onAddMember,
  onEditMember,
  onDeleteMember,
}: MembersViewProps) {
  const [membershipFilter, setMembershipFilter] =
    useState<MemberDirectoryTab>('Atlet');
  const [categoryGroupFilter, setCategoryGroupFilter] = useState<
    AthleteCategoryGroup | 'Semua'
  >('Semua');
  const [subCategoryFilter, setSubCategoryFilter] = useState<
    AthleteSubCategory | 'Semua'
  >('Semua');
  const [genderFilter, setGenderFilter] = useState<AthleteGenderFilter>('Semua');
  const [query, setQuery] = useState('');
  const [titleFilter, setTitleFilter] = useState<TitleCode | 'Semua'>('Semua');
  const [coachTitleFilter, setCoachTitleFilter] = useState<CoachTitleCode | 'Semua'>('Semua');
  const [arbiterTitleFilter, setArbiterTitleFilter] = useState<ArbiterTitleCode | 'Semua'>('Semua');
  const [cityFilter, setCityFilter] = useState<KepriCity | 'Semua'>('Semua');
  const [districtFilter, setDistrictFilter] = useState<BatamDistrict | 'Semua'>('Semua');
  const [deletingAthlete, setDeletingAthlete] = useState<Athlete | null>(null);

  const totalByMembership = useMemo(
    () => filterAthletes(athletes, { membershipType: membershipFilter }).length,
    [athletes, membershipFilter]
  );

  const filteredAthletes = useMemo(
    () =>
      filterAthletes(athletes, {
        query,
        membershipType: membershipFilter,
        title: titleFilter,
        coachTitle: coachTitleFilter,
        arbiterTitle: arbiterTitleFilter,
        categoryGroup:
          membershipFilter === 'Atlet' ? categoryGroupFilter : 'Semua',
        subCategory:
          membershipFilter === 'Atlet' &&
          (categoryGroupFilter === 'Junior' || categoryGroupFilter === 'Veteran')
            ? subCategoryFilter
            : 'Semua',
        gender: membershipFilter === 'Atlet' ? genderFilter : 'Semua',
        city: cityFilter,
        district: districtFilter,
      }),
    [
      athletes,
      query,
      membershipFilter,
      titleFilter,
      coachTitleFilter,
      arbiterTitleFilter,
      categoryGroupFilter,
      subCategoryFilter,
      genderFilter,
      cityFilter,
      districtFilter,
    ]
  );

  const hasActiveFilters =
    Boolean(query.trim()) ||
    titleFilter !== 'Semua' ||
    coachTitleFilter !== 'Semua' ||
    arbiterTitleFilter !== 'Semua' ||
    (membershipFilter === 'Atlet' && categoryGroupFilter !== 'Semua') ||
    (membershipFilter === 'Atlet' && genderFilter !== 'Semua') ||
    subCategoryFilter !== 'Semua' ||
    cityFilter !== 'Semua' ||
    districtFilter !== 'Semua';

  const handleMembershipChange = (nextType: MemberDirectoryTab) => {
    setMembershipFilter(nextType);
    if (nextType !== 'Atlet') {
      setCategoryGroupFilter('Semua');
      setSubCategoryFilter('Semua');
      setGenderFilter('Semua');
    }
  };

  const handleCategoryGroupChange = (
    nextGroup: AthleteCategoryGroup | 'Semua'
  ) => {
    setCategoryGroupFilter(nextGroup);
    setSubCategoryFilter('Semua');
  };

  const resetFilters = () => {
    setQuery('');
    setTitleFilter('Semua');
    setCoachTitleFilter('Semua');
    setArbiterTitleFilter('Semua');
    setCategoryGroupFilter('Semua');
    setSubCategoryFilter('Semua');
    setGenderFilter('Semua');
    setCityFilter('Semua');
    setDistrictFilter('Semua');
  };

  const membershipLabelLower = membershipFilter.toLowerCase();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#B91C1C] uppercase">
            Basis Data Resmi Federasi
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F2342] sm:text-3xl">
            Keanggotaan &amp; Profil Anggota Kepulauan Riau
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Menampilkan{' '}
            <span className="font-mono-tabular font-bold text-[#0F2342]">
              {filteredAthletes.length}
            </span>{' '}
            dari{' '}
            <span className="font-mono-tabular font-bold text-[#0F2342]">
              {totalByMembership}
            </span>{' '}
            {membershipLabelLower} terdaftar di Provinsi Kepulauan Riau.
          </p>
        </div>

        {isAdminMode && (
          <button
            type="button"
            onClick={onAddMember}
            className="inline-flex h-11 items-center gap-2 rounded-md bg-[#0F2342] px-4 text-xs font-bold text-white transition-colors hover:bg-[#173360] whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Anggota Baru</span>
          </button>
        )}
      </div>

      {/* Cascading Membership Bar: Keanggotaan (Atlet / Pengurus) + Adjacent Categories */}
      <div
        data-testid="membership-filter-bar"
        className="mt-6 flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-white p-4"
      >
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-700">
            Keanggotaan
          </span>
          <div
            role="tablist"
            aria-label="Jenis keanggotaan"
            className="inline-flex flex-wrap gap-1 rounded-md bg-slate-100 p-1"
          >
            {MEMBER_DIRECTORY_TABS.map((typeOption) => {
              const active = membershipFilter === typeOption;
              return (
                <button
                  key={typeOption}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleMembershipChange(typeOption)}
                  className={`h-9 rounded px-4 text-xs font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0F2342] text-white'
                      : 'text-slate-700 hover:text-[#0F2342]'
                  }`}
                >
                  {typeOption}
                </button>
              );
            })}
          </div>
        </div>

        {membershipFilter === 'Atlet' && (
          <div data-testid="athlete-category-group-bar">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Kategori Atlet
            </span>
            <div
              role="group"
              aria-label="Kategori atlet"
              className="inline-flex flex-wrap gap-1 rounded-md bg-slate-100 p-1"
            >
              <button
                type="button"
                aria-pressed={categoryGroupFilter === 'Semua'}
                onClick={() => handleCategoryGroupChange('Semua')}
                className={`h-9 rounded px-3 text-xs font-bold whitespace-nowrap transition-colors ${
                  categoryGroupFilter === 'Semua'
                    ? 'bg-[#0F2342] text-white'
                    : 'text-slate-700 hover:text-[#0F2342]'
                }`}
              >
                Semua
              </button>
              {CATEGORY_GROUP_OPTIONS.map((group) => {
                const active = categoryGroupFilter === group;
                return (
                  <button
                    key={group}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleCategoryGroupChange(group)}
                    className={`h-9 rounded px-3 text-xs font-bold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#0F2342] text-white'
                        : 'text-slate-700 hover:text-[#0F2342]'
                    }`}
                  >
                    {group}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {membershipFilter === 'Atlet' && (
          <div data-testid="athlete-gender-filter-bar">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Putra / Putri
            </span>
            <div
              role="group"
              aria-label="Filter putra dan putri"
              className="inline-flex flex-wrap gap-1 rounded-md bg-slate-100 p-1"
            >
              <button
                type="button"
                aria-pressed={genderFilter === 'Semua'}
                onClick={() => setGenderFilter('Semua')}
                className={`h-9 rounded px-3 text-xs font-bold whitespace-nowrap transition-colors ${
                  genderFilter === 'Semua'
                    ? 'bg-[#0F2342] text-white'
                    : 'text-slate-700 hover:text-[#0F2342]'
                }`}
              >
                Semua
              </button>
              {GENDER_OPTIONS.map((genderOption) => {
                const active = genderFilter === genderOption;
                return (
                  <button
                    key={genderOption}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGenderFilter(genderOption)}
                    className={`h-9 rounded px-3 text-xs font-bold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#0F2342] text-white'
                        : 'text-slate-700 hover:text-[#0F2342]'
                    }`}
                  >
                    {genderOption}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {membershipFilter === 'Atlet' && categoryGroupFilter === 'Junior' && (
          <div data-testid="junior-subcategory-bar" className="min-w-[170px]">
            <label
              htmlFor="filter-junior-ku"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Kelompok Umur (Junior)
            </label>
            <select
              id="filter-junior-ku"
              value={subCategoryFilter}
              onChange={(e) =>
                setSubCategoryFilter(
                  e.target.value as AthleteSubCategory | 'Semua'
                )
              }
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#0F2342] focus:outline-none"
            >
              <option value="Semua">Semua KU</option>
              {JUNIOR_SUBCATEGORY_OPTIONS.map((ku) => (
                <option key={ku} value={ku}>
                  {ku}
                </option>
              ))}
            </select>
          </div>
        )}

        {membershipFilter === 'Atlet' && categoryGroupFilter === 'Veteran' && (
          <div data-testid="veteran-subcategory-bar" className="min-w-[170px]">
            <label
              htmlFor="filter-veteran-age"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Kelompok Veteran
            </label>
            <select
              id="filter-veteran-age"
              value={subCategoryFilter}
              onChange={(e) =>
                setSubCategoryFilter(
                  e.target.value as AthleteSubCategory | 'Semua'
                )
              }
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#0F2342] focus:outline-none"
            >
              <option value="Semua">Semua Veteran</option>
              {VETERAN_SUBCATEGORY_OPTIONS.map((vCode) => (
                <option key={vCode} value={vCode}>
                  {vCode}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="mt-4 grid gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-2">
          <label
            htmlFor="member-search"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Cari Nama / Klub / Kota / Gelar
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="member-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Contoh: Godfrid, Tanjung Pinang, PNP, WNM..."
              className="h-10 w-full rounded-md border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-city"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Kota
          </label>
          <select
            id="filter-city"
            value={cityFilter}
            onChange={(e) => {
              const nextCity = e.target.value as KepriCity | 'Semua';
              setCityFilter(nextCity);
              if (nextCity !== 'Semua' && nextCity !== 'Kota Batam') {
                setDistrictFilter('Semua');
              }
            }}
            className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2342] focus:outline-none"
          >
            <option value="Semua">Semua Kota</option>
            {CITY_OPTIONS.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-district"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Kecamatan (Batam)
          </label>
          <select
            id="filter-district"
            value={districtFilter}
            onChange={(e) =>
              setDistrictFilter(e.target.value as BatamDistrict | 'Semua')
            }
            className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2342] focus:outline-none"
          >
            <option value="Semua">Semua Kecamatan</option>
            {DISTRICT_OPTIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-title"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Gelar Atlet
          </label>
          <select
            id="filter-title"
            value={titleFilter}
            onChange={(e) => setTitleFilter(e.target.value as TitleCode | 'Semua')}
            className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2342] focus:outline-none"
          >
            <option value="Semua">Semua Gelar</option>
            {TITLE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-coach-title"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Gelar Pelatih
          </label>
          <select
            id="filter-coach-title"
            value={coachTitleFilter}
            onChange={(e) =>
              setCoachTitleFilter(e.target.value as CoachTitleCode | 'Semua')
            }
            className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2342] focus:outline-none"
          >
            <option value="Semua">Semua Pelatih</option>
            {COACH_TITLE_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-arbiter-title"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Gelar Wasit
          </label>
          <select
            id="filter-arbiter-title"
            value={arbiterTitleFilter}
            onChange={(e) =>
              setArbiterTitleFilter(e.target.value as ArbiterTitleCode | 'Semua')
            }
            className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2342] focus:outline-none"
          >
            <option value="Semua">Semua Wasit</option>
            {ARBITER_TITLE_OPTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mt-3 flex items-center justify-end">
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Atur Ulang Filter</span>
          </button>
        </div>
      )}

      {/* Athletes / Pengurus Vertical List */}
      {filteredAthletes.length === 0 ? (
        <div className="mt-8 rounded-lg border border-slate-200 bg-white p-12 text-center">
          <p className="text-base font-bold text-slate-900">
            Tidak ada {membershipLabelLower} yang sesuai dengan filter pencarian
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Ubah kata kunci pencarian atau atur ulang pilihan filter keanggotaan,
            kota, gelar, dan kecamatan.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex h-10 items-center rounded-md bg-[#0F2342] px-4 text-xs font-bold text-white hover:bg-[#173360]"
          >
            Tampilkan Semua {membershipFilter}
          </button>
        </div>
      ) : (
        <div data-testid="members-list" className="mt-6 space-y-3">
          {filteredAthletes.map((athlete, idx) => {
            const birthDisplay = formatAthleteBirthDisplay(
              athlete.birthDate,
              athlete.birthYear
            );
            const age = calculateAthleteAge(
              athlete.birthDate,
              athlete.birthYear
            );
            const athleteCity = getAthleteCity(athlete);
            const locationDisplay = formatAthleteLocation({
              club: athlete.club,
              city: athleteCity,
              district: athlete.district,
            });
            const resolvedCommitteeRole = resolveAthleteCommitteeRole(
              athlete.fullName,
              athlete.committeeRole
            );
            const isPengurusOnly = athlete.federationStatus === 'Pengurus';
            const categoryLabel = formatAthleteCategoryLabel(athlete);

            return (
              <article
                key={athlete.id}
                className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 lg:flex-row lg:items-center lg:justify-between lg:px-5"
              >
                {/* Identity & Club */}
                <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
                  <span className="font-mono-tabular hidden w-7 shrink-0 text-right text-xs font-bold text-slate-400 sm:inline-block">
                    #{idx + 1}
                  </span>
                  <AthleteAvatar
                    name={athlete.fullName}
                    photoUrl={athlete.photoUrl}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <TitleBadge title={athlete.title} variant="player" />
                      {athlete.coachTitle && (
                        <TitleBadge title={athlete.coachTitle} variant="coach" />
                      )}
                      {athlete.arbiterTitle && (
                        <TitleBadge title={athlete.arbiterTitle} variant="arbiter" />
                      )}
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                          isPengurusOnly
                            ? 'border border-amber-200 bg-amber-50 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {athlete.federationStatus}
                      </span>
                      {!isPengurusOnly && (
                        <span className="text-xs text-slate-500">
                          {categoryLabel}
                          {!categoryLabel.includes(athlete.gender)
                            ? ` · ${athlete.gender}`
                            : ''}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 truncate text-base font-bold text-slate-900">
                      <button
                        type="button"
                        onClick={() => onSelectAthlete(athlete)}
                        className="text-left hover:text-[#0F2342] hover:underline"
                      >
                        {athlete.fullName}
                      </button>
                    </h2>
                    {resolvedCommitteeRole && (
                      <p className="mt-0.5 truncate text-xs font-semibold text-[#0F2342]">
                        {resolvedCommitteeRole}
                      </p>
                    )}
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      <span className="font-medium text-slate-800">
                        {locationDisplay}
                      </span>
                    </p>
                  </div>
                </div>

                {/* City, Birth Date, Age, Ratings & Actions */}
                <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center lg:border-t-0 lg:pt-0 lg:gap-5">
                  <div className="grid grid-cols-3 gap-4 sm:flex sm:items-center sm:gap-5">
                    <div className="min-w-[108px]">
                      <p className="text-[11px] font-medium text-slate-500">
                        Asal Kota
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-900">
                        {athleteCity}
                      </p>
                    </div>
                    <div className="min-w-[114px]">
                      <p className="text-[11px] font-medium text-slate-500">
                        Tanggal Lahir
                      </p>
                      <p className="font-mono-tabular mt-0.5 text-xs font-semibold text-slate-900">
                        {birthDisplay}
                      </p>
                    </div>
                    <div className="min-w-[68px]">
                      <p className="text-[11px] font-medium text-slate-500">
                        Umur
                      </p>
                      <p className="font-mono-tabular mt-0.5 text-xs font-semibold text-slate-900">
                        {age !== null ? `${age} tahun` : '-'}
                      </p>
                    </div>
                  </div>

                  {/* Compact Ratings (only shown for Atlet) */}
                  {!isPengurusOnly && (
                    <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-md border border-slate-200 bg-slate-50 py-1.5 text-center sm:w-48">
                      <div className="px-2">
                        <p className="text-[10px] font-medium text-slate-500">
                          STD
                        </p>
                        <p className="font-mono-tabular text-xs font-bold text-[#0F2342]">
                          {athlete.ratings.standard > 0
                            ? athlete.ratings.standard
                            : '-'}
                        </p>
                      </div>
                      <div className="px-2">
                        <p className="text-[10px] font-medium text-slate-500">
                          RPD
                        </p>
                        <p className="font-mono-tabular text-xs font-bold text-[#0F2342]">
                          {athlete.ratings.rapid > 0
                            ? athlete.ratings.rapid
                            : '-'}
                        </p>
                      </div>
                      <div className="px-2">
                        <p className="text-[10px] font-medium text-slate-500">
                          BLZ
                        </p>
                        <p className="font-mono-tabular text-xs font-bold text-[#0F2342]">
                          {athlete.ratings.blitz > 0
                            ? athlete.ratings.blitz
                            : '-'}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Row Actions */}
                  <div className="flex items-center gap-2 sm:ml-auto lg:ml-0">
                    <button
                      type="button"
                      onClick={() => onSelectAthlete(athlete)}
                      className="inline-flex h-9 items-center rounded-md border border-[#0F2342]/20 bg-slate-50 px-3 text-xs font-bold text-[#0F2342] hover:bg-[#0F2342] hover:text-white whitespace-nowrap"
                    >
                      Lihat Profil
                    </button>

                    {isAdminMode && (
                      <button
                        type="button"
                        onClick={() => onEditMember(athlete)}
                        aria-label={`Edit profil ${athlete.fullName}`}
                        className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    )}

                    {isAdminMode && onDeleteMember && (
                      <button
                        type="button"
                        data-testid={`delete-member-btn-${athlete.id}`}
                        onClick={() => setDeletingAthlete(athlete)}
                        aria-label={`Hapus profil ${athlete.fullName}`}
                        className="inline-flex h-9 items-center gap-1 rounded-md border border-red-200 bg-red-50 px-3 text-xs font-semibold text-[#B91C1C] hover:bg-red-100 whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {deletingAthlete && onDeleteMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setDeletingAthlete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-member-title"
            data-testid="confirm-delete-member-dialog"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3
                id="confirm-delete-member-title"
                className="text-base font-extrabold text-[#0F2342]"
              >
                Hapus Anggota?
              </h3>
              <button
                type="button"
                aria-label="Tutup dialog konfirmasi hapus"
                onClick={() => setDeletingAthlete(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-sm text-slate-700">
              <p>
                Anda akan menghapus data{' '}
                <strong className="text-slate-900">
                  {deletingAthlete.fullName}
                </strong>{' '}
                ({deletingAthlete.federationStatus}) dari direktori keanggotaan
                PERCASI Kota Batam.
              </p>
              <p className="text-xs text-slate-500">
                Data klasemen turnamen sebelumnya tidak ikut terhapus, namun profil
                anggota ini akan dihapus dari daftar keanggotaan.
              </p>
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setDeletingAthlete(null)}
                  className="inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  data-testid="confirm-delete-member-btn"
                  onClick={() => {
                    onDeleteMember(deletingAthlete);
                    setDeletingAthlete(null);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#B91C1C] px-4 text-xs font-bold text-white hover:bg-red-800"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ya, Hapus Anggota</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
