import {
  coursesFor,
  relationshipStatuses,
  type CampusDetails,
  type BranchCode,
  type Degree,
  type Visibility,
} from '@/lib/student-email';
import styles from './student-fields.module.css';

function Audience({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Visibility;
  onChange: (value: Visibility) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value as Visibility)}>
        <option value="me">Only me</option>
        <option value="followers">Followers</option>
        <option value="campus">Campus</option>
      </select>
    </label>
  );
}

export function StudentFields({
  value,
  code,
  onChange,
}: {
  value: CampusDetails;
  code: BranchCode | null;
  onChange: (v: CampusDetails) => void;
}) {
  const choices = coursesFor(value.degree, code ?? undefined);
  const update = (patch: Partial<CampusDetails>) => onChange({ ...value, ...patch });
  function programme(degree: Degree) {
    const courses = coursesFor(degree, code ?? undefined);
    update({
      degree,
      branch: courses.length === 1 ? courses[0]! : '',
      division: degree ? value.division : '',
    });
  }
  return (
    <div className={styles.fields}>
      <fieldset>
        <legend>Academic details</legend>
        <small>
          {code
            ? 'Department and entry year come from your verified BVM email.'
            : 'Optional. Choose your programme if you study at BVM.'}
        </small>
        <label>
          Degree
          <select value={value.degree} onChange={(e) => programme(e.target.value as Degree)}>
            {!code && <option value="">Not specified</option>}
            <option value="BTech">B.Tech</option>
            {coursesFor('MTech', code ?? undefined).length > 0 && <option value="MTech">M.Tech</option>}
          </select>
        </label>
        {value.degree && (
          <>
            <label>
              Branch
              <select required value={value.branch} onChange={(e) => update({ branch: e.target.value })}>
                <option disabled value="">
                  Choose your branch
                </option>
                {choices.map((title) => (
                  <option key={title}>{title}</option>
                ))}
              </select>
            </label>
            <label>
              Division
              <input
                placeholder="e.g. A"
                maxLength={8}
                pattern="[A-Za-z0-9\-]{1,8}"
                value={value.division}
                onChange={(e) => update({ division: e.target.value.toUpperCase() })}
              />
            </label>
          </>
        )}
        <label>
          Admission year
          <input
            type="number"
            min={1948}
            max={new Date().getUTCFullYear() + 1}
            readOnly={Boolean(code)}
            value={value.admissionYear ?? ''}
            onChange={(e) => update({ admissionYear: e.target.value ? Number(e.target.value) : null })}
          />
        </label>
        <Audience
          label="Academic visibility"
          value={value.academicVisibility}
          onChange={(academicVisibility) => update({ academicVisibility })}
        />
      </fieldset>
      <fieldset>
        <legend>Relationship</legend>
        <label>
          Relationship status
          <select
            value={value.relationshipStatus}
            onChange={(e) =>
              update({ relationshipStatus: e.target.value as CampusDetails['relationshipStatus'] })
            }
          >
            <option value="">Not specified</option>
            {relationshipStatuses.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        <Audience
          label="Relationship visibility"
          value={value.relationshipVisibility}
          onChange={(relationshipVisibility) => update({ relationshipVisibility })}
        />
      </fieldset>
    </div>
  );
}
