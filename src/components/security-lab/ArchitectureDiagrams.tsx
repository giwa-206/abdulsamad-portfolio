export function ArchitectureDiagrams() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Diagram 1: Request & Security Defense Pipeline */}
      <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6">
        <div className="mb-4">
          <p className="text-xs font-medium text-[#60A5FA]">Application Architecture Diagram</p>
          <h4 className="mt-1 font-display text-base font-semibold text-white">
            Defense-in-Depth Request Lifecycle
          </h4>
          <p className="mt-1 text-xs text-[#8E95A4]">
            Every API request traverses rate limiting, schema validation, JWT/RBAC checks, and parameterized persistence.
          </p>
        </div>

        <svg
          viewBox="0 0 560 220"
          role="img"
          aria-label="Defense-in-depth request architecture diagram from client through rate limiting, authentication, RBAC, and parameterized SQL persistence"
          className="w-full h-auto rounded-lg border border-white/[0.06] bg-[#090B11]"
        >
          <defs>
            <marker
              id="arch-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#60A5FA" />
            </marker>
          </defs>

          {/* Row 1 nodes */}
          <rect x="20" y="34" width="110" height="58" rx="8" fill="#11141E" stroke="#2D3648" />
          <text x="75" y="59" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="600">
            React Client
          </text>
          <text x="75" y="76" textAnchor="middle" fill="#8E95A4" fontSize="9.5">
            Bearer in Memory
          </text>

          <line x1="130" y1="63" x2="162" y2="63" stroke="#60A5FA" strokeWidth="1.5" markerEnd="url(#arch-arrow)" />

          <rect x="166" y="34" width="128" height="58" rx="8" fill="#11141E" stroke="#3B82F6" />
          <text x="230" y="59" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="600">
            API Boundary
          </text>
          <text x="230" y="76" textAnchor="middle" fill="#93C5FD" fontSize="9.5">
            Rate Limit + Validation
          </text>

          <line x1="294" y1="63" x2="326" y2="63" stroke="#60A5FA" strokeWidth="1.5" markerEnd="url(#arch-arrow)" />

          <rect x="330" y="34" width="128" height="58" rx="8" fill="#11141E" stroke="#10B981" />
          <text x="394" y="59" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="600">
            Auth &amp; RBAC
          </text>
          <text x="394" y="76" textAnchor="middle" fill="#6EE7B7" fontSize="9.5">
            HMAC JWT + Ownership
          </text>

          <line x1="394" y1="92" x2="394" y2="128" stroke="#60A5FA" strokeWidth="1.5" markerEnd="url(#arch-arrow)" />

          {/* Row 2 nodes */}
          <rect x="314" y="132" width="160" height="60" rx="8" fill="#11141E" stroke="#2D3648" />
          <text x="394" y="157" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="600">
            Relational SQL Store
          </text>
          <text x="394" y="174" textAnchor="middle" fill="#8E95A4" fontSize="9.5">
            Prepared Statements + FK
          </text>

          <rect x="20" y="132" width="234" height="60" rx="8" fill="#130E12" stroke="#7F1D1D" />
          <text x="137" y="155" textAnchor="middle" fill="#FCA5A5" fontSize="10.5" fontWeight="600">
            Fail-Closed Error Responses
          </text>
          <text x="137" y="173" textAnchor="middle" fill="#D1D5DB" fontSize="9.5">
            401 Auth · 403 RBAC/IDOR · 409 Replay · 429 Limit
          </text>

          <line x1="230" y1="92" x2="230" y2="128" stroke="#EF4444" strokeDasharray="3 3" strokeWidth="1.2" />
        </svg>
      </div>

      {/* Diagram 2: Relational Database Schema Relationships */}
      <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6">
        <div className="mb-4">
          <p className="text-xs font-medium text-[#60A5FA]">Database Relationships Diagram</p>
          <h4 className="mt-1 font-display text-base font-semibold text-white">
            Normalized Foreign-Key Schema Model
          </h4>
          <p className="mt-1 text-xs text-[#8E95A4]">
            Referential integrity and composite UNIQUE constraints across JobFlow, DevPulse, and CampusConnect.
          </p>
        </div>

        <svg
          viewBox="0 0 560 220"
          role="img"
          aria-label="Entity relationship diagram showing users linked to jobs and applications, monitored endpoints linked to check logs and incidents, and students linked to marketplace listings"
          className="w-full h-auto rounded-lg border border-white/[0.06] bg-[#090B11]"
        >
          {/* JobFlow ER cluster */}
          <rect x="18" y="22" width="156" height="82" rx="8" fill="#11141E" stroke="#3B82F6" />
          <text x="30" y="42" fill="#93C5FD" fontSize="10.5" fontWeight="700">
            users (JobFlow)
          </text>
          <text x="30" y="60" fill="#E2E6EE" fontSize="9.5">
            PK id · UNIQUE email
          </text>
          <text x="30" y="75" fill="#9BA1AE" fontSize="9.5">
            role (employer | applicant)
          </text>
          <text x="30" y="90" fill="#9BA1AE" fontSize="9.5">
            password_hash (scrypt)
          </text>

          <line x1="174" y1="54" x2="210" y2="54" stroke="#60A5FA" strokeWidth="1.5" />
          <text x="184" y="47" fill="#93C5FD" fontSize="9">
            1:N
          </text>

          <rect x="210" y="22" width="152" height="82" rx="8" fill="#11141E" stroke="#2D3648" />
          <text x="222" y="42" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
            jobs
          </text>
          <text x="222" y="60" fill="#E2E6EE" fontSize="9.5">
            PK id · FK employer_id
          </text>
          <text x="222" y="75" fill="#9BA1AE" fontSize="9.5">
            title · status (open/closed)
          </text>
          <text x="222" y="90" fill="#9BA1AE" fontSize="9.5">
            ON DELETE CASCADE
          </text>

          <line x1="362" y1="54" x2="396" y2="54" stroke="#60A5FA" strokeWidth="1.5" />
          <text x="372" y="47" fill="#93C5FD" fontSize="9">
            1:N
          </text>

          <rect x="396" y="22" width="146" height="82" rx="8" fill="#11141E" stroke="#10B981" />
          <text x="408" y="42" fill="#6EE7B7" fontSize="10.5" fontWeight="700">
            applications
          </text>
          <text x="408" y="60" fill="#E2E6EE" fontSize="9.5">
            FK job_id · FK applicant_id
          </text>
          <text x="408" y="75" fill="#6EE7B7" fontSize="9">
            UNIQUE(job_id, applicant_id)
          </text>
          <text x="408" y="90" fill="#9BA1AE" fontSize="9.5">
            status · cover_note
          </text>

          {/* DevPulse & Security Lab ER cluster */}
          <rect x="18" y="124" width="252" height="76" rx="8" fill="#11141E" stroke="#2D3648" />
          <text x="30" y="144" fill="#FFFFFF" fontSize="10.2" fontWeight="700">
            DevPulse: endpoints → check_logs
          </text>
          <text x="30" y="162" fill="#9BA1AE" fontSize="9.2">
            FK endpoint_id + INDEX(endpoint_id, checked_at)
          </text>
          <text x="30" y="178" fill="#9BA1AE" fontSize="9.2">
            incidents auto-opened &amp; resolved from probes
          </text>

          <rect x="284" y="124" width="258" height="76" rx="8" fill="#11141E" stroke="#2D3648" />
          <text x="296" y="144" fill="#FFFFFF" fontSize="10.2" fontWeight="700">
            Security Lab: orders · payments · coupons
          </text>
          <text x="296" y="162" fill="#9BA1AE" fontSize="9.2">
            orders.owner_id enforces IDOR object scoping
          </text>
          <text x="296" y="178" fill="#6EE7B7" fontSize="9.2">
            PK transaction_id · UNIQUE(coupon_code, user_id)
          </text>
        </svg>
      </div>
    </div>
  );
}
