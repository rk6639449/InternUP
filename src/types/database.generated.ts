export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      academic_blackout_periods: {
        Row: {
          academic_calendar_id: string
          created_at: string
          ends_on_exclusive: string
          id: string
          label: string | null
          reason_category: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          academic_calendar_id: string
          created_at?: string
          ends_on_exclusive: string
          id?: string
          label?: string | null
          reason_category: string
          starts_on: string
        }
        Update: {
          academic_calendar_id?: string
          created_at?: string
          ends_on_exclusive?: string
          id?: string
          label?: string | null
          reason_category?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_blackout_periods_academic_calendar_id_fkey"
            columns: ["academic_calendar_id"]
            isOneToOne: false
            referencedRelation: "academic_calendars"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_calendars: {
        Row: {
          academic_program_id: string | null
          academic_year: number
          college_id: string
          created_at: string
          ends_on_exclusive: string
          id: string
          semester: number
          starts_on: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_program_id?: string | null
          academic_year: number
          college_id: string
          created_at?: string
          ends_on_exclusive: string
          id?: string
          semester: number
          starts_on: string
          updated_at?: string
        }
        Update: {
          academic_program_id?: string | null
          academic_year?: number
          college_id?: string
          created_at?: string
          ends_on_exclusive?: string
          id?: string
          semester?: number
          starts_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_calendars_academic_program_id_college_id_fkey"
            columns: ["academic_program_id", "college_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id", "college_id"]
          },
          {
            foreignKeyName: "academic_calendars_college_id_fkey"
            columns: ["college_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_programs: {
        Row: {
          college_id: string
          created_at: string
          degree_type: string
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          college_id: string
          created_at?: string
          degree_type: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          college_id?: string
          created_at?: string
          degree_type?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_programs_college_id_fkey"
            columns: ["college_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_requirements: {
        Row: {
          academic_program_id: string
          academic_year: number
          approved_internship_categories: string[]
          created_at: string
          id: string
          internship_credit_required: boolean
          required_internship_hours: number
          semester: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_program_id: string
          academic_year: number
          approved_internship_categories?: string[]
          created_at?: string
          id?: string
          internship_credit_required?: boolean
          required_internship_hours?: number
          semester: number
          updated_at?: string
        }
        Update: {
          academic_program_id?: string
          academic_year?: number
          approved_internship_categories?: string[]
          created_at?: string
          id?: string
          internship_credit_required?: boolean
          required_internship_hours?: number
          semester?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_requirements_academic_program_id_fkey"
            columns: ["academic_program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_submissions: {
        Row: {
          answer_text: string
          evaluation_started_at: string | null
          evaluation_status: string
          graded_at: string | null
          grading: Json | null
          id: string
          skill_id: string | null
          started_at: string
          student_profile_id: string
          submitted_at: string | null
          task_version_id: string
        }
        ComputedFields: never
        Insert: {
          answer_text: string
          evaluation_started_at?: string | null
          evaluation_status?: string
          graded_at?: string | null
          grading?: Json | null
          id?: string
          skill_id?: string | null
          started_at?: string
          student_profile_id: string
          submitted_at?: string | null
          task_version_id: string
        }
        Update: {
          answer_text?: string
          evaluation_started_at?: string | null
          evaluation_status?: string
          graded_at?: string | null
          grading?: Json | null
          id?: string
          skill_id?: string | null
          started_at?: string
          student_profile_id?: string
          submitted_at?: string | null
          task_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_submissions_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_submissions_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assessment_submissions_task_version_id_fkey"
            columns: ["task_version_id"]
            isOneToOne: false
            referencedRelation: "assessment_task_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_task_capabilities: {
        Row: {
          criterion_id: string
          skill_id: string
          task_version_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          criterion_id: string
          skill_id: string
          task_version_id: string
          weight: number
        }
        Update: {
          criterion_id?: string
          skill_id?: string
          task_version_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "assessment_task_capabilities_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_task_capabilities_task_version_id_fkey"
            columns: ["task_version_id"]
            isOneToOne: false
            referencedRelation: "assessment_task_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_task_versions: {
        Row: {
          approved_at: string | null
          created_at: string
          difficulty: number
          id: string
          rubric: NonNullable<Json>
          rubric_version: string
          scenario: string
          task_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          created_at?: string
          difficulty: number
          id?: string
          rubric: NonNullable<Json>
          rubric_version: string
          scenario: string
          task_id: string
          version_number: number
        }
        Update: {
          approved_at?: string | null
          created_at?: string
          difficulty?: number
          id?: string
          rubric?: NonNullable<Json>
          rubric_version?: string
          scenario?: string
          task_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "assessment_task_versions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "assessment_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_tasks: {
        Row: {
          category_id: string
          created_at: string
          current_version_id: string | null
          generated_by: string | null
          generation_token: string | null
          id: string
          language: string | null
          skill_id: string | null
          status: Database["public"]["Enums"]["assessment_task_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          current_version_id?: string | null
          generated_by?: string | null
          generation_token?: string | null
          id?: string
          language?: string | null
          skill_id?: string | null
          status?: Database["public"]["Enums"]["assessment_task_status"]
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          current_version_id?: string | null
          generated_by?: string | null
          generation_token?: string | null
          id?: string
          language?: string | null
          skill_id?: string | null
          status?: Database["public"]["Enums"]["assessment_task_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_tasks_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "skill_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_tasks_current_version_fk"
            columns: ["id", "current_version_id"]
            isOneToOne: true
            referencedRelation: "assessment_task_versions"
            referencedColumns: ["task_id", "id"]
          },
          {
            foreignKeyName: "assessment_tasks_generated_by_fkey"
            columns: ["generated_by"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assessment_tasks_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_profile_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          request_id: string | null
          safe_metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_profile_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          request_id?: string | null
          safe_metadata?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_profile_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          request_id?: string | null
          safe_metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      colleges: {
        Row: {
          created_at: string
          district: string
          id: string
          is_active: boolean
          name: string
          slug: string
          state_code: string
          university_id: string
          updated_at: string
          verification_status: Database["public"]["Enums"]["institution_verification_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          district: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          state_code?: string
          university_id: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["institution_verification_status"]
        }
        Update: {
          created_at?: string
          district?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          state_code?: string
          university_id?: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["institution_verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "colleges_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_memberships: {
        Row: {
          created_at: string
          employer_profile_id: string
          granted_by: string | null
          id: string
          is_active: boolean
          membership_role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employer_profile_id: string
          granted_by?: string | null
          id?: string
          is_active?: boolean
          membership_role: string
          user_id: string
        }
        Update: {
          created_at?: string
          employer_profile_id?: string
          granted_by?: string | null
          id?: string
          is_active?: boolean
          membership_role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employer_memberships_employer_profile_id_fkey"
            columns: ["employer_profile_id"]
            isOneToOne: false
            referencedRelation: "employer_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employer_memberships_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employer_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_profiles: {
        Row: {
          city: string | null
          created_at: string
          description: string | null
          district: string | null
          id: string
          industry: string
          organization_name: string
          organization_type: Database["public"]["Enums"]["employer_type"]
          slug: string
          state_code: string
          updated_at: string
          verification_reviewed_at: string | null
          verification_status: Database["public"]["Enums"]["employer_verification_status"]
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          description?: string | null
          district?: string | null
          id?: string
          industry: string
          organization_name: string
          organization_type: Database["public"]["Enums"]["employer_type"]
          slug: string
          state_code?: string
          updated_at?: string
          verification_reviewed_at?: string | null
          verification_status?: Database["public"]["Enums"]["employer_verification_status"]
          website_url?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          description?: string | null
          district?: string | null
          id?: string
          industry?: string
          organization_name?: string
          organization_type?: Database["public"]["Enums"]["employer_type"]
          slug?: string
          state_code?: string
          updated_at?: string
          verification_reviewed_at?: string | null
          verification_status?: Database["public"]["Enums"]["employer_verification_status"]
          website_url?: string | null
        }
        Relationships: []
      }
      employer_verifications: {
        Row: {
          created_at: string
          employer_profile_id: string
          evidence_references: string[]
          gstin: string | null
          id: string
          review_reason: string | null
          review_status: Database["public"]["Enums"]["employer_verification_status"]
          reviewed_at: string | null
          reviewer_profile_id: string | null
          submitted_by: string
          submitted_status: Database["public"]["Enums"]["employer_verification_status"]
          udyam_registration: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employer_profile_id: string
          evidence_references?: string[]
          gstin?: string | null
          id?: string
          review_reason?: string | null
          review_status?: Database["public"]["Enums"]["employer_verification_status"]
          reviewed_at?: string | null
          reviewer_profile_id?: string | null
          submitted_by: string
          submitted_status?: Database["public"]["Enums"]["employer_verification_status"]
          udyam_registration?: string | null
        }
        Update: {
          created_at?: string
          employer_profile_id?: string
          evidence_references?: string[]
          gstin?: string | null
          id?: string
          review_reason?: string | null
          review_status?: Database["public"]["Enums"]["employer_verification_status"]
          reviewed_at?: string | null
          reviewer_profile_id?: string | null
          submitted_by?: string
          submitted_status?: Database["public"]["Enums"]["employer_verification_status"]
          udyam_registration?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employer_verifications_employer_profile_id_fkey"
            columns: ["employer_profile_id"]
            isOneToOne: false
            referencedRelation: "employer_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employer_verifications_reviewer_profile_id_fkey"
            columns: ["reviewer_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employer_verifications_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      flexmatch_proposals: {
        Row: {
          created_at: string
          employer_approved_at: string | null
          expires_at: string
          id: string
          internship_id: string
          internship_terms_version_id: string
          match_result_id: string
          mismatch_explanation: string
          proposed_duration_weeks: number
          proposed_end_date_exclusive: string
          proposed_start_date: string
          proposed_total_hours: number
          proposed_weekly_hours: number
          status: Database["public"]["Enums"]["flexmatch_proposal_status"]
          student_approved_at: string | null
          student_profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employer_approved_at?: string | null
          expires_at: string
          id?: string
          internship_id: string
          internship_terms_version_id: string
          match_result_id: string
          mismatch_explanation: string
          proposed_duration_weeks: number
          proposed_end_date_exclusive: string
          proposed_start_date: string
          proposed_total_hours: number
          proposed_weekly_hours: number
          status?: Database["public"]["Enums"]["flexmatch_proposal_status"]
          student_approved_at?: string | null
          student_profile_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          employer_approved_at?: string | null
          expires_at?: string
          id?: string
          internship_id?: string
          internship_terms_version_id?: string
          match_result_id?: string
          mismatch_explanation?: string
          proposed_duration_weeks?: number
          proposed_end_date_exclusive?: string
          proposed_start_date?: string
          proposed_total_hours?: number
          proposed_weekly_hours?: number
          status?: Database["public"]["Enums"]["flexmatch_proposal_status"]
          student_approved_at?: string | null
          student_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "flexmatch_proposals_internship_id_internship_terms_version_fkey"
            columns: ["internship_id", "internship_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["internship_id", "id"]
          },
          {
            foreignKeyName: "flexmatch_proposals_match_result_id_fkey"
            columns: ["match_result_id"]
            isOneToOne: false
            referencedRelation: "match_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flexmatch_proposals_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      institution_memberships: {
        Row: {
          college_id: string | null
          created_at: string
          granted_by: string | null
          id: string
          institution_kind: Database["public"]["Enums"]["institution_kind"]
          is_active: boolean
          university_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          college_id?: string | null
          created_at?: string
          granted_by?: string | null
          id?: string
          institution_kind: Database["public"]["Enums"]["institution_kind"]
          is_active?: boolean
          university_id?: string | null
          user_id: string
        }
        Update: {
          college_id?: string | null
          created_at?: string
          granted_by?: string | null
          id?: string
          institution_kind?: Database["public"]["Enums"]["institution_kind"]
          is_active?: boolean
          university_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "institution_memberships_college_id_fkey"
            columns: ["college_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "institution_memberships_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "institution_memberships_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "institution_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      internship_commitments: {
        Row: {
          created_at: string
          ends_on_exclusive: string
          id: string
          internship_id: string
          internship_offer_id: string
          internship_terms_version_id: string
          starts_on: string
          status: Database["public"]["Enums"]["internship_commitment_status"]
          student_profile_id: string
          total_hours: number
          weekly_hours: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on_exclusive: string
          id?: string
          internship_id: string
          internship_offer_id: string
          internship_terms_version_id: string
          starts_on: string
          status?: Database["public"]["Enums"]["internship_commitment_status"]
          student_profile_id: string
          total_hours: number
          weekly_hours: number
        }
        Update: {
          created_at?: string
          ends_on_exclusive?: string
          id?: string
          internship_id?: string
          internship_offer_id?: string
          internship_terms_version_id?: string
          starts_on?: string
          status?: Database["public"]["Enums"]["internship_commitment_status"]
          student_profile_id?: string
          total_hours?: number
          weekly_hours?: number
        }
        Relationships: [
          {
            foreignKeyName: "internship_commitments_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internship_commitments_internship_id_internship_terms_vers_fkey"
            columns: ["internship_id", "internship_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["internship_id", "id"]
          },
          {
            foreignKeyName: "internship_commitments_internship_offer_id_fkey"
            columns: ["internship_offer_id"]
            isOneToOne: true
            referencedRelation: "internship_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internship_commitments_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      internship_drafts: {
        Row: {
          content: NonNullable<Json>
          employer_profile_id: string
          internship_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          employer_profile_id: string
          internship_id: string
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          employer_profile_id?: string
          internship_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "internship_drafts_employer_profile_id_fkey"
            columns: ["employer_profile_id"]
            isOneToOne: false
            referencedRelation: "employer_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internship_drafts_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: true
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
        ]
      }
      internship_flags: {
        Row: {
          created_at: string
          id: string
          internship_id: string
          reason_code: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          safe_evidence: NonNullable<Json>
          severity: number
          source: string
          status: Database["public"]["Enums"]["internship_flag_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          internship_id: string
          reason_code: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          safe_evidence?: NonNullable<Json>
          severity?: number
          source: string
          status?: Database["public"]["Enums"]["internship_flag_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          internship_id?: string
          reason_code?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          safe_evidence?: NonNullable<Json>
          severity?: number
          source?: string
          status?: Database["public"]["Enums"]["internship_flag_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "internship_flags_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internship_flags_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      internship_offers: {
        Row: {
          accepted_at: string | null
          created_at: string
          created_by: string
          expires_at: string
          id: string
          idempotency_key: string
          internship_id: string
          internship_terms_version_id: string
          offered_end_date_exclusive: string
          offered_start_date: string
          offered_stipend_paise: number
          offered_total_hours: number
          offered_weekly_hours: number
          status: Database["public"]["Enums"]["internship_offer_status"]
          student_profile_id: string
          terms_snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          idempotency_key: string
          internship_id: string
          internship_terms_version_id: string
          offered_end_date_exclusive: string
          offered_start_date: string
          offered_stipend_paise: number
          offered_total_hours: number
          offered_weekly_hours: number
          status?: Database["public"]["Enums"]["internship_offer_status"]
          student_profile_id: string
          terms_snapshot: NonNullable<Json>
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          idempotency_key?: string
          internship_id?: string
          internship_terms_version_id?: string
          offered_end_date_exclusive?: string
          offered_start_date?: string
          offered_stipend_paise?: number
          offered_total_hours?: number
          offered_weekly_hours?: number
          status?: Database["public"]["Enums"]["internship_offer_status"]
          student_profile_id?: string
          terms_snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "internship_offers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internship_offers_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internship_offers_internship_id_internship_terms_version_i_fkey"
            columns: ["internship_id", "internship_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["internship_id", "id"]
          },
          {
            foreignKeyName: "internship_offers_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      internship_program_requirements: {
        Row: {
          academic_program_id: string
          created_at: string
          internship_id: string
        }
        ComputedFields: never
        Insert: {
          academic_program_id: string
          created_at?: string
          internship_id: string
        }
        Update: {
          academic_program_id?: string
          created_at?: string
          internship_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "internship_program_requirements_academic_program_id_fkey"
            columns: ["academic_program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internship_program_requirements_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
        ]
      }
      internship_skill_requirements: {
        Row: {
          created_at: string
          internship_terms_version_id: string
          is_required: boolean
          is_trainable: boolean
          skill_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          internship_terms_version_id: string
          is_required?: boolean
          is_trainable?: boolean
          skill_id: string
          weight?: number
        }
        Update: {
          created_at?: string
          internship_terms_version_id?: string
          is_required?: boolean
          is_trainable?: boolean
          skill_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "internship_skill_requirements_internship_terms_version_id_fkey"
            columns: ["internship_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internship_skill_requirements_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      internship_term_categories: {
        Row: {
          internship_terms_version_id: string
          skill_category_id: string
        }
        ComputedFields: never
        Insert: {
          internship_terms_version_id: string
          skill_category_id: string
        }
        Update: {
          internship_terms_version_id?: string
          skill_category_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "internship_term_categories_internship_terms_version_id_fkey"
            columns: ["internship_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internship_term_categories_skill_category_id_fkey"
            columns: ["skill_category_id"]
            isOneToOne: false
            referencedRelation: "skill_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      internship_terms_versions: {
        Row: {
          additional_terms: NonNullable<Json>
          city: string | null
          created_at: string
          description: string
          district: string | null
          duration_weeks: number | null
          earliest_start_date: string
          eligible_academic_years: number[]
          end_date_exclusive: string | null
          guaranteed_stipend_paise: number
          hours_per_week: number | null
          id: string
          internship_id: string
          joining_date: string | null
          latest_start_date: string
          learning_objectives: string[]
          max_duration_weeks: number
          max_total_hours: number | null
          max_weekly_hours: number
          mentor_name: string | null
          mentor_role: string | null
          min_duration_weeks: number
          min_total_hours: number
          min_weekly_hours: number
          paid_status: string
          ppo: Database["public"]["Enums"]["ppo_status"]
          ppo_conditions: string | null
          preferred_duration_weeks: number
          preferred_weekly_hours: number
          responsibilities: string[]
          stipend_basis: Database["public"]["Enums"]["stipend_basis"] | null
          stipend_frequency:
            | Database["public"]["Enums"]["stipend_frequency"]
            | null
          student_charges_paise: number
          title: string
          total_internship_hours: number | null
          version_number: number
          work_mode: Database["public"]["Enums"]["work_mode"]
        }
        ComputedFields: never
        Insert: {
          additional_terms?: NonNullable<Json>
          city?: string | null
          created_at?: string
          description: string
          district?: string | null
          duration_weeks?: number | null
          earliest_start_date: string
          eligible_academic_years?: number[]
          end_date_exclusive?: never
          guaranteed_stipend_paise: number
          hours_per_week?: number | null
          id?: string
          internship_id: string
          joining_date?: string | null
          latest_start_date: string
          learning_objectives: string[]
          max_duration_weeks: number
          max_total_hours?: number | null
          max_weekly_hours: number
          mentor_name?: string | null
          mentor_role?: string | null
          min_duration_weeks: number
          min_total_hours: number
          min_weekly_hours: number
          paid_status: string
          ppo?: Database["public"]["Enums"]["ppo_status"]
          ppo_conditions?: string | null
          preferred_duration_weeks: number
          preferred_weekly_hours: number
          responsibilities: string[]
          stipend_basis?: Database["public"]["Enums"]["stipend_basis"] | null
          stipend_frequency?:
            | Database["public"]["Enums"]["stipend_frequency"]
            | null
          student_charges_paise?: number
          title: string
          total_internship_hours?: never
          version_number: number
          work_mode: Database["public"]["Enums"]["work_mode"]
        }
        Update: {
          additional_terms?: NonNullable<Json>
          city?: string | null
          created_at?: string
          description?: string
          district?: string | null
          duration_weeks?: number | null
          earliest_start_date?: string
          eligible_academic_years?: number[]
          end_date_exclusive?: never
          guaranteed_stipend_paise?: number
          hours_per_week?: number | null
          id?: string
          internship_id?: string
          joining_date?: string | null
          latest_start_date?: string
          learning_objectives?: string[]
          max_duration_weeks?: number
          max_total_hours?: number | null
          max_weekly_hours?: number
          mentor_name?: string | null
          mentor_role?: string | null
          min_duration_weeks?: number
          min_total_hours?: number
          min_weekly_hours?: number
          paid_status?: string
          ppo?: Database["public"]["Enums"]["ppo_status"]
          ppo_conditions?: string | null
          preferred_duration_weeks?: number
          preferred_weekly_hours?: number
          responsibilities?: string[]
          stipend_basis?: Database["public"]["Enums"]["stipend_basis"] | null
          stipend_frequency?:
            | Database["public"]["Enums"]["stipend_frequency"]
            | null
          student_charges_paise?: number
          title?: string
          total_internship_hours?: never
          version_number?: number
          work_mode?: Database["public"]["Enums"]["work_mode"]
        }
        Relationships: [
          {
            foreignKeyName: "internship_terms_versions_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
        ]
      }
      internships: {
        Row: {
          admin_approved_terms_version_id: string | null
          available_positions: number
          created_at: string
          current_terms_version_id: string | null
          employer_profile_id: string
          id: string
          shortlist_quota: number
          status: Database["public"]["Enums"]["internship_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_approved_terms_version_id?: string | null
          available_positions?: number
          created_at?: string
          current_terms_version_id?: string | null
          employer_profile_id: string
          id?: string
          shortlist_quota?: number
          status?: Database["public"]["Enums"]["internship_status"]
          updated_at?: string
        }
        Update: {
          admin_approved_terms_version_id?: string | null
          available_positions?: number
          created_at?: string
          current_terms_version_id?: string | null
          employer_profile_id?: string
          id?: string
          shortlist_quota?: number
          status?: Database["public"]["Enums"]["internship_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "internships_admin_approved_terms_fk"
            columns: ["id", "admin_approved_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["internship_id", "id"]
          },
          {
            foreignKeyName: "internships_current_terms_fk"
            columns: ["id", "current_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["internship_id", "id"]
          },
          {
            foreignKeyName: "internships_employer_profile_id_fkey"
            columns: ["employer_profile_id"]
            isOneToOne: false
            referencedRelation: "employer_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      match_interests: {
        Row: {
          contact_share_consented_at: string | null
          contact_share_revoked_at: string | null
          created_at: string
          employer_interested_at: string | null
          id: string
          internship_id: string
          internship_terms_version_id: string
          student_interested_at: string | null
          student_profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_share_consented_at?: string | null
          contact_share_revoked_at?: string | null
          created_at?: string
          employer_interested_at?: string | null
          id?: string
          internship_id: string
          internship_terms_version_id: string
          student_interested_at?: string | null
          student_profile_id: string
          updated_at?: string
        }
        Update: {
          contact_share_consented_at?: string | null
          contact_share_revoked_at?: string | null
          created_at?: string
          employer_interested_at?: string | null
          id?: string
          internship_id?: string
          internship_terms_version_id?: string
          student_interested_at?: string | null
          student_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_interests_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_interests_internship_id_internship_terms_version_id_fkey"
            columns: ["internship_id", "internship_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["internship_id", "id"]
          },
          {
            foreignKeyName: "match_interests_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      match_results: {
        Row: {
          algorithm_version: string
          calculated_at: string
          created_at: string
          eligibility: Database["public"]["Enums"]["match_eligibility_status"]
          employer_suitability_score: number
          explanation_components: NonNullable<Json>
          failed_mandatory_constraints: string[]
          id: string
          input_fingerprint: string
          internship_id: string
          internship_terms_version_id: string
          invalidated_at: string | null
          is_current: boolean
          matched_skill_ids: string[]
          reciprocal_score: number
          student_profile_id: string
          student_satisfaction_score: number
        }
        ComputedFields: never
        Insert: {
          algorithm_version: string
          calculated_at?: string
          created_at?: string
          eligibility: Database["public"]["Enums"]["match_eligibility_status"]
          employer_suitability_score: number
          explanation_components?: NonNullable<Json>
          failed_mandatory_constraints?: string[]
          id?: string
          input_fingerprint: string
          internship_id: string
          internship_terms_version_id: string
          invalidated_at?: string | null
          is_current?: boolean
          matched_skill_ids?: string[]
          reciprocal_score: number
          student_profile_id: string
          student_satisfaction_score: number
        }
        Update: {
          algorithm_version?: string
          calculated_at?: string
          created_at?: string
          eligibility?: Database["public"]["Enums"]["match_eligibility_status"]
          employer_suitability_score?: number
          explanation_components?: NonNullable<Json>
          failed_mandatory_constraints?: string[]
          id?: string
          input_fingerprint?: string
          internship_id?: string
          internship_terms_version_id?: string
          invalidated_at?: string | null
          is_current?: boolean
          matched_skill_ids?: string[]
          reciprocal_score?: number
          student_profile_id?: string
          student_satisfaction_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "match_results_internship_id_internship_terms_version_id_fkey"
            columns: ["internship_id", "internship_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["internship_id", "id"]
          },
          {
            foreignKeyName: "match_results_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      offer_events: {
        Row: {
          actor_profile_id: string | null
          created_at: string
          event_type: string
          id: string
          internship_offer_id: string
          safe_metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_profile_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          internship_offer_id: string
          safe_metadata?: NonNullable<Json>
        }
        Update: {
          actor_profile_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          internship_offer_id?: string
          safe_metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "offer_events_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_events_internship_offer_id_fkey"
            columns: ["internship_offer_id"]
            isOneToOne: false
            referencedRelation: "internship_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: Database["public"]["Enums"]["account_status"]
          created_at: string
          full_name: string
          id: string
          onboarding_completed: boolean
          preferred_language: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_status?: Database["public"]["Enums"]["account_status"]
          created_at?: string
          full_name: string
          id: string
          onboarding_completed?: boolean
          preferred_language?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          account_status?: Database["public"]["Enums"]["account_status"]
          created_at?: string
          full_name?: string
          id?: string
          onboarding_completed?: boolean
          preferred_language?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      shortlist_entries: {
        Row: {
          accepted_offer_id: string | null
          created_at: string
          exposed_at: string | null
          id: string
          internship_id: string
          invitation_responded_at: string | null
          invitation_response: string | null
          invitation_sent_at: string | null
          invitation_terms_version_id: string | null
          match_result_id: string | null
          position: number
          pseudonymous_code: string
          status: Database["public"]["Enums"]["shortlist_entry_status"]
          student_profile_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_offer_id?: string | null
          created_at?: string
          exposed_at?: string | null
          id?: string
          internship_id: string
          invitation_responded_at?: string | null
          invitation_response?: string | null
          invitation_sent_at?: string | null
          invitation_terms_version_id?: string | null
          match_result_id?: string | null
          position: number
          pseudonymous_code: string
          status?: Database["public"]["Enums"]["shortlist_entry_status"]
          student_profile_id: string
        }
        Update: {
          accepted_offer_id?: string | null
          created_at?: string
          exposed_at?: string | null
          id?: string
          internship_id?: string
          invitation_responded_at?: string | null
          invitation_response?: string | null
          invitation_sent_at?: string | null
          invitation_terms_version_id?: string | null
          match_result_id?: string | null
          position?: number
          pseudonymous_code?: string
          status?: Database["public"]["Enums"]["shortlist_entry_status"]
          student_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shortlist_entries_accepted_offer_id_fkey"
            columns: ["accepted_offer_id"]
            isOneToOne: true
            referencedRelation: "internship_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shortlist_entries_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shortlist_entries_match_result_id_fkey"
            columns: ["match_result_id"]
            isOneToOne: false
            referencedRelation: "match_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shortlist_entries_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shortlist_invitation_terms_fk"
            columns: ["internship_id", "invitation_terms_version_id"]
            isOneToOne: false
            referencedRelation: "internship_terms_versions"
            referencedColumns: ["internship_id", "id"]
          },
        ]
      }
      skill_aliases: {
        Row: {
          alias_text: string
          created_at: string
          id: string
          language_code: string | null
          normalized_alias: string | null
          skill_id: string
        }
        ComputedFields: never
        Insert: {
          alias_text: string
          created_at?: string
          id?: string
          language_code?: string | null
          normalized_alias?: never
          skill_id: string
        }
        Update: {
          alias_text?: string
          created_at?: string
          id?: string
          language_code?: string | null
          normalized_alias?: never
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_aliases_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
        }
        Relationships: []
      }
      skill_evidence: {
        Row: {
          assessed_at: string | null
          assessor_model_version: string | null
          confidence: number | null
          created_at: string
          evidence_excerpts: string[]
          evidence_level: Database["public"]["Enums"]["evidence_level"]
          expires_at: string | null
          id: string
          review_status: Database["public"]["Enums"]["evidence_review_status"]
          reviewer_profile_id: string | null
          rubric_version: string | null
          score: number | null
          skill_id: string
          student_profile_id: string
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          assessed_at?: string | null
          assessor_model_version?: string | null
          confidence?: number | null
          created_at?: string
          evidence_excerpts?: string[]
          evidence_level: Database["public"]["Enums"]["evidence_level"]
          expires_at?: string | null
          id?: string
          review_status?: Database["public"]["Enums"]["evidence_review_status"]
          reviewer_profile_id?: string | null
          rubric_version?: string | null
          score?: number | null
          skill_id: string
          student_profile_id: string
          submission_id?: string | null
        }
        Update: {
          assessed_at?: string | null
          assessor_model_version?: string | null
          confidence?: number | null
          created_at?: string
          evidence_excerpts?: string[]
          evidence_level?: Database["public"]["Enums"]["evidence_level"]
          expires_at?: string | null
          id?: string
          review_status?: Database["public"]["Enums"]["evidence_review_status"]
          reviewer_profile_id?: string | null
          rubric_version?: string | null
          score?: number | null
          skill_id?: string
          student_profile_id?: string
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "skill_evidence_reviewer_profile_id_fkey"
            columns: ["reviewer_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_evidence_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_evidence_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "skill_evidence_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "assessment_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          category_id: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          description?: string | null
          id: string
          is_active?: boolean
          name: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "skills_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "skill_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      student_availability: {
        Row: {
          created_at: string
          ends_on_exclusive: string
          id: string
          max_weekly_hours: number
          preferred_weekly_hours: number | null
          starts_on: string
          student_profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on_exclusive: string
          id?: string
          max_weekly_hours: number
          preferred_weekly_hours?: number | null
          starts_on: string
          student_profile_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_on_exclusive?: string
          id?: string
          max_weekly_hours?: number
          preferred_weekly_hours?: number | null
          starts_on?: string
          student_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_availability_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      student_blackout_dates: {
        Row: {
          created_at: string
          ends_on_exclusive: string
          id: string
          reason_category: string
          starts_on: string
          student_profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on_exclusive: string
          id?: string
          reason_category?: string
          starts_on: string
          student_profile_id: string
        }
        Update: {
          created_at?: string
          ends_on_exclusive?: string
          id?: string
          reason_category?: string
          starts_on?: string
          student_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_blackout_dates_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      student_evidence_shares: {
        Row: {
          consented_at: string
          id: string
          internship_id: string
          revoked_at: string | null
          skill_evidence_id: string
          student_profile_id: string
        }
        ComputedFields: never
        Insert: {
          consented_at?: string
          id?: string
          internship_id: string
          revoked_at?: string | null
          skill_evidence_id: string
          student_profile_id: string
        }
        Update: {
          consented_at?: string
          id?: string
          internship_id?: string
          revoked_at?: string | null
          skill_evidence_id?: string
          student_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_evidence_shares_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_evidence_shares_skill_evidence_id_student_profile__fkey"
            columns: ["skill_evidence_id", "student_profile_id"]
            isOneToOne: false
            referencedRelation: "skill_evidence"
            referencedColumns: ["id", "student_profile_id"]
          },
          {
            foreignKeyName: "student_evidence_shares_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      student_interests: {
        Row: {
          created_at: string
          id: string
          interest_key: string
          priority: number
          skill_category_id: string | null
          student_profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          interest_key: string
          priority?: number
          skill_category_id?: string | null
          student_profile_id: string
        }
        Update: {
          created_at?: string
          id?: string
          interest_key?: string
          priority?: number
          skill_category_id?: string | null
          student_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_interests_skill_category_id_fkey"
            columns: ["skill_category_id"]
            isOneToOne: false
            referencedRelation: "skill_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_interests_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      student_preferences: {
        Row: {
          acceptable_work_modes: Database["public"]["Enums"]["work_mode"][]
          maximum_weekly_hours: number
          minimum_stipend_paise: number | null
          non_negotiable_requirements: NonNullable<Json>
          ppo_preference: Database["public"]["Enums"]["ppo_preference"]
          preferred_districts: string[]
          preferred_duration_weeks: number | null
          preferred_weekly_hours: number | null
          preferred_work_modes: Database["public"]["Enums"]["work_mode"][]
          required_academic_hours: number
          stipend_basis: string | null
          student_profile_id: string
          target_stipend_paise: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acceptable_work_modes?: Database["public"]["Enums"]["work_mode"][]
          maximum_weekly_hours?: number
          minimum_stipend_paise?: number | null
          non_negotiable_requirements?: NonNullable<Json>
          ppo_preference?: Database["public"]["Enums"]["ppo_preference"]
          preferred_districts?: string[]
          preferred_duration_weeks?: number | null
          preferred_weekly_hours?: number | null
          preferred_work_modes?: Database["public"]["Enums"]["work_mode"][]
          required_academic_hours?: number
          stipend_basis?: string | null
          student_profile_id: string
          target_stipend_paise?: number | null
          updated_at?: string
        }
        Update: {
          acceptable_work_modes?: Database["public"]["Enums"]["work_mode"][]
          maximum_weekly_hours?: number
          minimum_stipend_paise?: number | null
          non_negotiable_requirements?: NonNullable<Json>
          ppo_preference?: Database["public"]["Enums"]["ppo_preference"]
          preferred_districts?: string[]
          preferred_duration_weeks?: number | null
          preferred_weekly_hours?: number | null
          preferred_work_modes?: Database["public"]["Enums"]["work_mode"][]
          required_academic_hours?: number
          stipend_basis?: string | null
          student_profile_id?: string
          target_stipend_paise?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_preferences_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: true
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      student_private_contacts: {
        Row: {
          contact_email: string | null
          phone_e164: string | null
          student_profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          phone_e164?: string | null
          student_profile_id: string
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          phone_e164?: string | null
          student_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_private_contacts_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: true
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      student_profiles: {
        Row: {
          academic_program_id: string | null
          academic_year: number | null
          college_id: string | null
          created_at: string
          enrollment_status: Database["public"]["Enums"]["enrollment_verification_status"]
          enrollment_verified_at: string | null
          home_district: string | null
          profile_id: string
          semester: number | null
          university_id: string | null
          updated_at: string
          visibility_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          academic_program_id?: string | null
          academic_year?: number | null
          college_id?: string | null
          created_at?: string
          enrollment_status?: Database["public"]["Enums"]["enrollment_verification_status"]
          enrollment_verified_at?: string | null
          home_district?: string | null
          profile_id: string
          semester?: number | null
          university_id?: string | null
          updated_at?: string
          visibility_enabled?: boolean
        }
        Update: {
          academic_program_id?: string | null
          academic_year?: number | null
          college_id?: string | null
          created_at?: string
          enrollment_status?: Database["public"]["Enums"]["enrollment_verification_status"]
          enrollment_verified_at?: string | null
          home_district?: string | null
          profile_id?: string
          semester?: number | null
          university_id?: string | null
          updated_at?: string
          visibility_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "student_profiles_academic_program_id_college_id_fkey"
            columns: ["academic_program_id", "college_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id", "college_id"]
          },
          {
            foreignKeyName: "student_profiles_college_id_university_id_fkey"
            columns: ["college_id", "university_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id", "university_id"]
          },
          {
            foreignKeyName: "student_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_profiles_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      student_skills: {
        Row: {
          created_at: string
          declared_level: Database["public"]["Enums"]["declared_skill_level"]
          skill_id: string
          student_profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          declared_level?: Database["public"]["Enums"]["declared_skill_level"]
          skill_id: string
          student_profile_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          declared_level?: Database["public"]["Enums"]["declared_skill_level"]
          skill_id?: string
          student_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_skills_student_profile_id_fkey"
            columns: ["student_profile_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      universities: {
        Row: {
          created_at: string
          district: string
          id: string
          is_active: boolean
          name: string
          slug: string
          state_code: string
          updated_at: string
          verification_status: Database["public"]["Enums"]["institution_verification_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          district: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          state_code?: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["institution_verification_status"]
        }
        Update: {
          created_at?: string
          district?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          state_code?: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["institution_verification_status"]
        }
        Relationships: []
      }
      user_reports: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          internship_id: string | null
          reported_profile_id: string | null
          reporter_profile_id: string
          resolution_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["user_report_status"]
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description: string
          id?: string
          internship_id?: string | null
          reported_profile_id?: string | null
          reporter_profile_id: string
          resolution_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["user_report_status"]
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          internship_id?: string | null
          reported_profile_id?: string | null
          reporter_profile_id?: string
          resolution_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["user_report_status"]
        }
        Relationships: [
          {
            foreignKeyName: "user_reports_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_reports_reported_profile_id_fkey"
            columns: ["reported_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_reports_reporter_profile_id_fkey"
            columns: ["reporter_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_resolve_internship_flag: {
        Args: { p_flag_id: string; p_note: string; p_resolution: string }
        Returns: undefined
      }
      admin_review_employer_verification: {
        Args: {
          p_decision: string
          p_reason?: string
          p_verification_id: string
        }
        Returns: undefined
      }
      admin_set_internship_status: {
        Args: { p_internship_id: string; p_reason?: string; p_status: string }
        Returns: undefined
      }
      claim_skill_assessment_evaluation: {
        Args: { p_attempt: string; p_student: string }
        Returns: string
      }
      complete_employer_onboarding: {
        Args: {
          district: string
          industry: string
          organization_name: string
          organization_type: Database["public"]["Enums"]["employer_type"]
        }
        Returns: undefined
      }
      complete_skill_assessment: {
        Args: {
          p_attempt: string
          p_claim: string
          p_grading: Json
          p_model: string
          p_quotes: string[]
          p_score: number
          p_student: string
        }
        Returns: boolean
      }
      confirm_recruitment_invitation: {
        Args: { p_decision: string; p_invitation: string }
        Returns: string
      }
      consume_internship_ai_quota: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      employer_change_internship_status: {
        Args: { p_internship_id: string; p_status: string }
        Returns: undefined
      }
      employer_offer_history: {
        Args: Record<PropertyKey, never>
        Returns: {
          accepted_at: string
          expires_at: string
          id: string
          internship_id: string
          status: string
          title: string
        }[]
      }
      employer_private_shortlist: {
        Args: Record<PropertyKey, never>
        Returns: {
          candidate_code: string
          internship_id: string
          rank_position: number
          state: string
          title: string
        }[]
      }
      employer_recruitment_entries: {
        Args: Record<PropertyKey, never>
        Returns: {
          candidate_code: string
          confirmed: boolean
          contact_email: string
          contact_phone: string
          internship_id: string
          rank_position: number
          responded_at: string
          sent_at: string
          state: string
          title: string
        }[]
      }
      employer_recruitment_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          accepted_count: number
          declined_count: number
          internship_id: string
          remaining_positions: number
          sent_count: number
          shortlist_count: number
          status: string
          title: string
          total_positions: number
        }[]
      }
      employer_submit_verification: {
        Args: {
          p_evidence_references: string[]
          p_gstin: string
          p_udyam_registration: string
        }
        Returns: string
      }
      fairspread_student_inputs: {
        Args: Record<PropertyKey, never>
        Returns: Json[]
      }
      fixed_match_candidates: {
        Args: {
          p_internship: string
          p_terms_version: string
          p_viewer: string
        }
        Returns: Json[]
      }
      fixed_match_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fixed_match_openings: {
        Args: Record<PropertyKey, never>
        Returns: Json[]
      }
      manage_private_shortlist: {
        Args: {
          p_candidate: string
          p_employer: string
          p_internship: string
          p_operation: string
          p_terms_version: string
        }
        Returns: undefined
      }
      publish_internship_draft: {
        Args: { p_internship_id: string; p_terms: Json }
        Returns: string
      }
      publish_reviewed_internship: {
        Args: { p_actor: string; p_internship_id: string; p_terms: Json }
        Returns: string
      }
      register_employer_user: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reserve_internship_ai_usage: {
        Args: {
          p_actor: string
          p_employer: string
          p_kind: string
          p_per_day: number
          p_per_minute: number
        }
        Returns: number
      }
      respond_to_internship_invitation: {
        Args: { p_decision: string; p_invitation: string }
        Returns: undefined
      }
      save_internship_draft: {
        Args: {
          p_available_positions: number
          p_content: Json
          p_internship_id: string
          p_shortlist_quota: number
        }
        Returns: string
      }
      save_student_taxonomy: {
        Args: { p_category_ids: string[]; p_skill_ids: string[] }
        Returns: undefined
      }
      set_recruitment_contact_consent: {
        Args: { p_invitation: string; p_share: boolean }
        Returns: boolean
      }
      start_skill_assessment: {
        Args: {
          p_cooldown_hours: number
          p_language: string
          p_skill: string
          p_student: string
        }
        Returns: Json
      }
      store_skill_assessment: {
        Args: {
          p_language: string
          p_quiz: Json
          p_skill: string
          p_token: string
        }
        Returns: string
      }
      student_invitation_inbox: {
        Args: Record<PropertyKey, never>
        Returns: {
          can_accept: boolean
          employer_name: string
          id: string
          is_demo: boolean
          joining_date: string
          sent_at: string
          state: string
          title: string
        }[]
      }
      student_recruitment_inbox: {
        Args: Record<PropertyKey, never>
        Returns: {
          can_accept: boolean
          confirmed: boolean
          consented: boolean
          employer_email: string
          employer_name: string
          end_date: string
          id: string
          is_demo: boolean
          joining_date: string
          mode: string
          offer_id: string
          ppo: string
          ppo_conditions: string
          responded_at: string
          sent_at: string
          state: string
          stipend_basis: string
          stipend_paise: number
          title: string
          weekly_hours: number
          weeks: number
        }[]
      }
      withdraw_recruitment_invitation: {
        Args: { p_candidate: string; p_internship: string }
        Returns: string
      }
    }
    Enums: {
      account_status: "active" | "suspended" | "deleted"
      assessment_task_status: "draft" | "approved" | "retired"
      declared_skill_level: "beginner" | "intermediate" | "advanced"
      employer_type:
        | "company"
        | "startup"
        | "msme"
        | "nonprofit"
        | "public_sector"
      employer_verification_status:
        | "pending"
        | "under_review"
        | "verified"
        | "rejected"
        | "suspended"
      enrollment_verification_status:
        | "unverified"
        | "pending"
        | "verified"
        | "rejected"
      evidence_level: "declared" | "demonstrated" | "human_reviewed"
      evidence_review_status: "pending_review" | "accepted" | "rejected"
      flexmatch_proposal_status:
        | "pending_student"
        | "pending_employer"
        | "approved"
        | "rejected"
        | "expired"
        | "withdrawn"
      institution_kind: "university" | "college"
      institution_verification_status:
        | "unverified"
        | "pending"
        | "verified"
        | "rejected"
        | "suspended"
      internship_commitment_status:
        | "active"
        | "completed"
        | "cancelled"
        | "disputed"
      internship_flag_status: "open" | "under_review" | "resolved" | "dismissed"
      internship_offer_status:
        | "pending"
        | "accepted"
        | "rejected"
        | "expired"
        | "withdrawn"
      internship_status:
        | "draft"
        | "pending_review"
        | "published"
        | "paused"
        | "closed"
        | "rejected"
      match_eligibility_status: "eligible" | "ineligible"
      ppo_preference: "required" | "preferred" | "indifferent"
      ppo_status: "available" | "not_available" | "case_by_case"
      shortlist_entry_status: "considering" | "invited" | "archived"
      stipend_basis: "month" | "total" | "hour"
      stipend_frequency: "weekly" | "monthly" | "one_time" | "end_of_internship"
      user_report_status: "open" | "under_review" | "resolved" | "dismissed"
      user_role: "student" | "employer" | "institution_admin" | "platform_admin"
      work_mode: "remote" | "hybrid" | "onsite"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_status: ["active", "suspended", "deleted"],
      assessment_task_status: ["draft", "approved", "retired"],
      declared_skill_level: ["beginner", "intermediate", "advanced"],
      employer_type: [
        "company",
        "startup",
        "msme",
        "nonprofit",
        "public_sector",
      ],
      employer_verification_status: [
        "pending",
        "under_review",
        "verified",
        "rejected",
        "suspended",
      ],
      enrollment_verification_status: [
        "unverified",
        "pending",
        "verified",
        "rejected",
      ],
      evidence_level: ["declared", "demonstrated", "human_reviewed"],
      evidence_review_status: ["pending_review", "accepted", "rejected"],
      flexmatch_proposal_status: [
        "pending_student",
        "pending_employer",
        "approved",
        "rejected",
        "expired",
        "withdrawn",
      ],
      institution_kind: ["university", "college"],
      institution_verification_status: [
        "unverified",
        "pending",
        "verified",
        "rejected",
        "suspended",
      ],
      internship_commitment_status: [
        "active",
        "completed",
        "cancelled",
        "disputed",
      ],
      internship_flag_status: ["open", "under_review", "resolved", "dismissed"],
      internship_offer_status: [
        "pending",
        "accepted",
        "rejected",
        "expired",
        "withdrawn",
      ],
      internship_status: [
        "draft",
        "pending_review",
        "published",
        "paused",
        "closed",
        "rejected",
      ],
      match_eligibility_status: ["eligible", "ineligible"],
      ppo_preference: ["required", "preferred", "indifferent"],
      ppo_status: ["available", "not_available", "case_by_case"],
      shortlist_entry_status: ["considering", "invited", "archived"],
      stipend_basis: ["month", "total", "hour"],
      stipend_frequency: ["weekly", "monthly", "one_time", "end_of_internship"],
      user_report_status: ["open", "under_review", "resolved", "dismissed"],
      user_role: ["student", "employer", "institution_admin", "platform_admin"],
      work_mode: ["remote", "hybrid", "onsite"],
    },
  },
} as const
