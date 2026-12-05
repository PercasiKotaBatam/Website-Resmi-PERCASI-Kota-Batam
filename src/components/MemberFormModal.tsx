import { Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  ArbiterTitleCode,
  Athlete,
  AthleteCategoryGroup,
  AthleteMembershipType,
  AthleteSubCategory,
  BatamDistrict,
  CoachTitleCode,
  KepriCity,
  TitleCode,
} from '../types/chess';
import {
  ARBITER_TITLE_OPTIONS,
  CATEGORY_GROUP_OPTIONS,
  CITY_OPTIONS,
  COACH_TITLE_OPTIONS,
  DISTRICT_OPTIONS,
  JUNIOR_SUBCATEGORY_OPTIONS,
  MEMBERSHIP_TYPE_OPTIONS,
  TITLE_OPTIONS,
  VETERAN_SUBCATEGORY_OPTIONS,
  calculateAthleteAge,
  getAthleteCategoryParts,
  getAthleteCity,
  resolveJuniorKuFromAge,
} from '../utils/portalLogic';
import { compressImageToBase64 } from '../utils/storage';
import { AthleteAvatar } from './AthleteAvatar';

interface MemberFormModalProps {
  isOpen: boolean;
  editingAthlete: Athlete | null;
  onClose: () => void;
  onSave: (athlete: Athlete, isEdit: boolean) => void;
}

export function MemberFormModal({
  isOpen,
  editingAthlete,
  onClose,
  onSave,
}: MemberFormModalProps) {
  const [fullName, setFullName] = useState('');
  const [membershipType, setMembershipType] =
    useState<AthleteMembershipType>('Atlet');
  const [title, setTitle] = useState<TitleCode>('Non-Gelar');
  const [coachTitle, setCoachTitle] = useState<CoachTitleCode | ''>('');
  const [arbiterTitle, setArbiterTitle] = useState<ArbiterTitleCode | ''>('');
  const [committeeRole, setCommitteeRole] = useState('');
  const [categoryGroup, setCategoryGroup] =
    useState<AthleteCategoryGroup>('Senior');
  const [subCategory, setSubCategory] = useState<AthleteSubCategory | ''>('');
  const [gender, setGender] = useState<'Putra' | 'Putri'>('Putra');
  const [birthDate, setBirthDate] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [club, setClub] = useState('');
  const [city, setCity] = useState<KepriCity>('Kota Batam');
  const [district, setDistrict] = useState<BatamDistrict | '-'>('Batam Kota');
  const [standard, setStandard] = useState('1600');
  const [rapid, setRapid] = useState('1600');
  const [blitz, setBlitz] = useState('1600');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingAthlete) {
      const resolvedCity = getAthleteCity(editingAthlete);
      const catParts = getAthleteCategoryParts(editingAthlete);
      setFullName(editingAthlete.fullName);
      setMembershipType(
        editingAthlete.federationStatus === 'Pengurus' ? 'Pengurus' : 'Atlet'
      );
      setTitle(editingAthlete.title);
      setCoachTitle(editingAthlete.coachTitle ?? '');
      setArbiterTitle(editingAthlete.arbiterTitle ?? '');
      setCommitteeRole(editingAthlete.committeeRole ?? '');
      setCategoryGroup(catParts.group);
      setSubCategory(catParts.subCategory ?? '');
      setGender(editingAthlete.gender);
      setBirthDate(editingAthlete.birthDate ?? '');
      setBirthYear(editingAthlete.birthYear ? String(editingAthlete.birthYear) : '');
      setClub(editingAthlete.club);
      setCity(resolvedCity);
      setDistrict(
        resolvedCity === 'Kota Batam'
          ? editingAthlete.district === '-'
            ? 'Batam Kota'
            : editingAthlete.district
          : '-'
      );
      setStandard(String(editingAthlete.ratings.standard));
      setRapid(String(editingAthlete.ratings.rapid));
      setBlitz(String(editingAthlete.ratings.blitz));
      setBio(editingAthlete.bio);
      setPhotoUrl(editingAthlete.photoUrl);
    } else {
      setFullName('');
      setMembershipType('Atlet');
      setTitle('Non-Gelar');
      setCoachTitle('');
      setArbiterTitle('');
      setCommitteeRole('');
      setCategoryGroup('Senior');
      setSubCategory('');
      setGender('Putra');
      setBirthDate('');
      setBirthYear('2001');
      setClub('Semanggi Chess Club');
      setCity('Kota Batam');
      setDistrict('Batam Kota');
      setStandard('1650');
      setRapid('1650');
      setBlitz('1650');
      setBio('');
      setPhotoUrl(undefined);
    }
    setError('');
  }, [isOpen, editingAthlete]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const compressed = await compressImageToBase64(file, 360, 0.8);
      setPhotoUrl(compressed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memproses foto profil.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const syncJuniorKuIfApplicable = (
    nextBirthDate: string,
    nextBirthYearStr: string,
    nextGroup: AthleteCategoryGroup = categoryGroup
  ) => {
    if (nextGroup !== 'Junior') return;
    const parsedYear = nextBirthYearStr.trim()
      ? Number.parseInt(nextBirthYearStr.trim(), 10)
      : undefined;
    const matchedKu = resolveJuniorKuFromAge(
      nextBirthDate.trim() || undefined,
      parsedYear && !Number.isNaN(parsedYear) ? parsedYear : undefined
    );
    if (matchedKu) {
      setSubCategory(matchedKu);
    }
  };

  const handleCategoryGroupChange = (nextGroup: AthleteCategoryGroup) => {
    setCategoryGroup(nextGroup);
    if (nextGroup === 'Junior') {
      const parsedYear = birthYear.trim()
        ? Number.parseInt(birthYear.trim(), 10)
        : undefined;
      const ageMatchedKu = resolveJuniorKuFromAge(
        birthDate.trim() || undefined,
        parsedYear && !Number.isNaN(parsedYear) ? parsedYear : undefined
      );
      if (ageMatchedKu) {
        setSubCategory(ageMatchedKu);
      } else if (!(JUNIOR_SUBCATEGORY_OPTIONS as string[]).includes(subCategory)) {
        setSubCategory('KU-18');
      }
    } else if (nextGroup === 'Veteran') {
      if (!(VETERAN_SUBCATEGORY_OPTIONS as string[]).includes(subCategory)) {
        setSubCategory('V-50');
      }
    } else {
      setSubCategory('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedClub = club.trim() || '-';

    if (!trimmedName) {
      setError('Nama lengkap anggota wajib diisi.');
      return;
    }
    if (membershipType === 'Atlet' && !club.trim()) {
      setError('Nama klub atau komunitas catur Batam wajib diisi.');
      return;
    }

    const trimmedBirthDate = birthDate.trim();
    if (trimmedBirthDate && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedBirthDate)) {
      setError('Format tanggal lahir tidak valid.');
      return;
    }

    const birthDateYear = trimmedBirthDate
      ? Number.parseInt(trimmedBirthDate.slice(0, 4), 10)
      : undefined;
    const trimmedBirth = birthYear.trim();
    const parsedBirth =
      birthDateYear ?? (trimmedBirth ? Number.parseInt(trimmedBirth, 10) : undefined);

    if (
      parsedBirth !== undefined &&
      (Number.isNaN(parsedBirth) || parsedBirth < 1935 || parsedBirth > 2022)
    ) {
      setError('Tahun/tanggal lahir tidak valid (1935–2022).');
      return;
    }

    let parsedStd = 0;
    let parsedRpd = 0;
    let parsedBlz = 0;

    if (membershipType === 'Atlet') {
      parsedStd = Number.parseInt(standard, 10);
      parsedRpd = Number.parseInt(rapid, 10);
      parsedBlz = Number.parseInt(blitz, 10);

      const isValidRating = (r: number) =>
        !Number.isNaN(r) && (r === 0 || (r >= 800 && r <= 2900));
      if (![parsedStd, parsedRpd, parsedBlz].every(isValidRating)) {
        setError(
          'Nilai rating Standard, Rapid, dan Blitz harus 0 (non-rating) atau antara 800–2900.'
        );
        return;
      }
    }

    const normalizedDistrict: BatamDistrict | '-' =
      city === 'Kota Batam'
        ? district === '-'
          ? 'Batam Kota'
          : district
        : '-';

    const trimmedCommitteeRole = committeeRole.trim();
    const validSubCategory =
      membershipType === 'Atlet' &&
      ((categoryGroup === 'Junior' &&
        (JUNIOR_SUBCATEGORY_OPTIONS as string[]).includes(subCategory)) ||
        (categoryGroup === 'Veteran' &&
          (VETERAN_SUBCATEGORY_OPTIONS as string[]).includes(subCategory)))
        ? (subCategory as AthleteSubCategory)
        : undefined;

    const payload: Athlete = {
      id: editingAthlete?.id ?? `ath-${Date.now()}`,
      fullName: trimmedName,
      title,
      ...(coachTitle ? { coachTitle } : {}),
      ...(arbiterTitle ? { arbiterTitle } : {}),
      ...(trimmedCommitteeRole ? { committeeRole: trimmedCommitteeRole } : {}),
      category: membershipType === 'Pengurus' ? 'Senior' : categoryGroup,
      ...(validSubCategory ? { subCategory: validSubCategory } : {}),
      gender,
      ...(trimmedBirthDate ? { birthDate: trimmedBirthDate } : {}),
      ...(parsedBirth !== undefined ? { birthYear: parsedBirth } : {}),
      club: trimmedClub,
      city,
      district: normalizedDistrict,
      photoUrl,
      ratings: {
        standard: parsedStd,
        rapid: parsedRpd,
        blitz: parsedBlz,
      },
      bio:
        bio.trim() ||
        (membershipType === 'Pengurus'
          ? `Pengurus Pengkot PERCASI Kota Batam${
              trimmedCommitteeRole ? ` (${trimmedCommitteeRole})` : ''
            }.`
          : city === 'Kota Batam'
            ? `Atlet catur terdaftar Pengkot PERCASI Kota Batam wilayah ${normalizedDistrict}.`
            : `Atlet catur asal ${city} terdaftar Pengprov PERCASI Kepulauan Riau.`),
      federationStatus: membershipType,
      tournamentHistory: editingAthlete?.tournamentHistory ?? [],
    };

    onSave(payload, Boolean(editingAthlete));
    onClose();
  };

  const previewBirthYear = birthYear.trim()
    ? Number.parseInt(birthYear.trim(), 10)
    : undefined;
  const previewAge = calculateAthleteAge(
    birthDate.trim() || undefined,
    previewBirthYear && !Number.isNaN(previewBirthYear) ? previewBirthYear : undefined
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-form-title"
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h2
            id="member-form-title"
            className="text-lg font-extrabold text-[#0F2342]"
          >
            {editingAthlete
              ? `Edit Data Anggota: ${editingAthlete.fullName}`
              : 'Tambah Anggota PERCASI Batam Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir anggota"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-[#B91C1C]"
            >
              {error}
            </div>
          )}

          {/* Photo Upload & Preview */}
          <div className="flex flex-col gap-4 rounded-md border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
            <AthleteAvatar
              name={fullName || 'Atlet Baru'}
              photoUrl={photoUrl}
              size="lg"
            />
            <div className="flex-1">
              <label
                htmlFor="member-photo-upload"
                className="block text-xs font-bold text-slate-800"
              >
                Foto Profil Resmi (Otomatis Dikompresi)
              </label>
              <p className="mt-0.5 text-xs text-slate-500">
                Format JPG/PNG. Gambar dikompresi otomatis di peramban agar
                ringan disimpan di localStorage.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label
                  htmlFor="member-photo-upload"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {uploadingPhoto ? 'Memproses...' : 'Pilih Foto'}
                  </span>
                </label>
                <input
                  id="member-photo-upload"
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl(undefined)}
                    className="inline-flex h-9 items-center rounded-md px-2.5 text-xs font-semibold text-[#B91C1C] hover:bg-red-50"
                  >
                    Hapus Foto
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="member-fullname"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Nama Lengkap *
              </label>
              <input
                id="member-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Aditya Pratama"
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              />
            </div>

            {/* Cascading Keanggotaan + Kategori + SubKategori */}
            <div className="sm:col-span-2 flex flex-wrap items-end gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Keanggotaan *
                </span>
                <div
                  role="group"
                  aria-label="Status keanggotaan"
                  className="inline-flex rounded-md border border-slate-300 bg-white p-0.5"
                >
                  {MEMBERSHIP_TYPE_OPTIONS.map((opt) => {
                    const active = membershipType === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setMembershipType(opt)}
                        className={`h-9 rounded px-3.5 text-xs font-bold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[#0F2342] text-white'
                            : 'text-slate-700 hover:text-[#0F2342]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {membershipType === 'Atlet' && (
                <div className="min-w-[140px]">
                  <label
                    htmlFor="member-category"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Kategori Atlet
                  </label>
                  <select
                    id="member-category"
                    value={categoryGroup}
                    onChange={(e) =>
                      handleCategoryGroupChange(
                        e.target.value as AthleteCategoryGroup
                      )
                    }
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
                  >
                    {CATEGORY_GROUP_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {membershipType === 'Atlet' && categoryGroup === 'Junior' && (
                <div className="min-w-[140px]">
                  <label
                    htmlFor="member-junior-sub"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Kelompok Umur
                  </label>
                  <select
                    id="member-junior-sub"
                    value={subCategory || 'KU-18'}
                    onChange={(e) =>
                      setSubCategory(e.target.value as AthleteSubCategory)
                    }
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
                  >
                    {JUNIOR_SUBCATEGORY_OPTIONS.map((ku) => (
                      <option key={ku} value={ku}>
                        {ku}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {membershipType === 'Atlet' && categoryGroup === 'Veteran' && (
                <div className="min-w-[140px]">
                  <label
                    htmlFor="member-veteran-sub"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Kelompok Veteran
                  </label>
                  <select
                    id="member-veteran-sub"
                    value={subCategory || 'V-50'}
                    onChange={(e) =>
                      setSubCategory(e.target.value as AthleteSubCategory)
                    }
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
                  >
                    {VETERAN_SUBCATEGORY_OPTIONS.map((vCode) => (
                      <option key={vCode} value={vCode}>
                        {vCode}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="member-title"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Gelar Catur (Pemain)
              </label>
              <select
                id="member-title"
                value={title}
                onChange={(e) => setTitle(e.target.value as TitleCode)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              >
                {TITLE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="member-coach-title"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Gelar Pelatih
              </label>
              <select
                id="member-coach-title"
                value={coachTitle}
                onChange={(e) => setCoachTitle(e.target.value as CoachTitleCode | '')}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              >
                <option value="">Tidak Ada</option>
                {COACH_TITLE_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="member-arbiter-title"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Gelar Wasit
              </label>
              <select
                id="member-arbiter-title"
                value={arbiterTitle}
                onChange={(e) => setArbiterTitle(e.target.value as ArbiterTitleCode | '')}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              >
                <option value="">Tidak Ada</option>
                {ARBITER_TITLE_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="member-gender"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Putra / Putri
              </label>
              <select
                id="member-gender"
                value={gender}
                onChange={(e) =>
                  setGender(e.target.value as 'Putra' | 'Putri')
                }
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              >
                <option value="Putra">Putra</option>
                <option value="Putri">Putri</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="member-birthdate"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Tanggal Lahir{' '}
                {previewAge !== null && (
                  <span className="font-normal text-slate-500">
                    (Umur: {previewAge} tahun)
                  </span>
                )}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  id="member-birthdate"
                  type="date"
                  min="1935-01-01"
                  max="2022-12-31"
                  value={birthDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBirthDate(val);
                    let nextYear = birthYear;
                    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
                      nextYear = val.slice(0, 4);
                      setBirthYear(nextYear);
                    }
                    syncJuniorKuIfApplicable(val, nextYear);
                  }}
                  className="font-mono-tabular h-10 w-full rounded-md border border-slate-300 px-2.5 text-xs focus:border-[#0F2342] focus:outline-none sm:text-sm"
                />
                <input
                  id="member-birthyear"
                  type="number"
                  min={1935}
                  max={2022}
                  aria-label="Tahun Lahir"
                  placeholder="Tahun"
                  value={birthYear}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBirthYear(val);
                    syncJuniorKuIfApplicable(birthDate, val);
                  }}
                  className="font-mono-tabular h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="member-city"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Asal Kota / Kabupaten *
              </label>
              <select
                id="member-city"
                value={city}
                onChange={(e) => {
                  const nextCity = e.target.value as KepriCity;
                  setCity(nextCity);
                  if (nextCity === 'Kota Batam' && district === '-') {
                    setDistrict('Batam Kota');
                  } else if (nextCity !== 'Kota Batam') {
                    setDistrict('-');
                  }
                }}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              >
                {CITY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="member-district"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Kecamatan di Batam
              </label>
              <select
                id="member-district"
                disabled={city !== 'Kota Batam'}
                value={city === 'Kota Batam' ? district : '-'}
                onChange={(e) => setDistrict(e.target.value as BatamDistrict | '-')}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
              >
                {city !== 'Kota Batam' && <option value="-">-</option>}
                {DISTRICT_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="member-club"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Klub Catur {membershipType === 'Atlet' ? '*' : '(Opsional)'}
              </label>
              <input
                id="member-club"
                type="text"
                required={membershipType === 'Atlet'}
                value={club}
                onChange={(e) => setClub(e.target.value)}
                placeholder="Contoh: Semanggi Chess Club atau - jika perorangan"
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="member-committee-role"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Jabatan Pengurus PERCASI (Opsional)
              </label>
              <input
                id="member-committee-role"
                type="text"
                maxLength={160}
                value={committeeRole}
                onChange={(e) => setCommitteeRole(e.target.value)}
                placeholder="Contoh: Ketua PERCASI Kota Batam, Wakil Sekretaris 1 PERCASI Kota Batam"
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              />
            </div>
          </div>

          {/* Ratings (only for Atlet) */}
          {membershipType === 'Atlet' && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="member-std"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Rating Standard
                </label>
                <input
                  id="member-std"
                  type="number"
                  min={0}
                  max={2900}
                  value={standard}
                  onChange={(e) => setStandard(e.target.value)}
                  className="font-mono-tabular h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="member-rpd"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Rating Rapid
                </label>
                <input
                  id="member-rpd"
                  type="number"
                  min={0}
                  max={2900}
                  value={rapid}
                  onChange={(e) => setRapid(e.target.value)}
                  className="font-mono-tabular h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="member-blz"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Rating Blitz
                </label>
                <input
                  id="member-blz"
                  type="number"
                  min={0}
                  max={2900}
                  value={blitz}
                  onChange={(e) => setBlitz(e.target.value)}
                  className="font-mono-tabular h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="member-bio"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Biografi Singkat / Catatan Prestasi
            </label>
            <textarea
              id="member-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ringkasan spesialisasi pembukaan atau prestasi tingkat kota/provinsi..."
              className="w-full rounded-md border border-slate-300 p-3 text-sm focus:border-[#0F2342] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-md bg-[#0F2342] px-5 text-xs font-bold text-white hover:bg-[#173360]"
            >
              {editingAthlete ? 'Simpan Perubahan' : 'Daftarkan Anggota'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
