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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          bank_name: string | null
          current_balance: number | null
          id: string
          is_joint: boolean | null
          name: string
          owner_id: string
          type: Database["public"]["Enums"]["account_type"]
        }
        ComputedFields: never
        Insert: {
          bank_name?: string | null
          current_balance?: number | null
          id: string
          is_joint?: boolean | null
          name: string
          owner_id: string
          type: Database["public"]["Enums"]["account_type"]
        }
        Update: {
          bank_name?: string | null
          current_balance?: number | null
          id?: string
          is_joint?: boolean | null
          name?: string
          owner_id?: string
          type?: Database["public"]["Enums"]["account_type"]
        }
        Relationships: [
          {
            foreignKeyName: "accounts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          accounts_sorting: string[]
          budget_mode: string
          carryover_strategy: string
          family_variable_budget: number
          id: string
          monthly_envelope: number | null
          operations_sorting: string[]
          period_type: Database["public"]["Enums"]["period_type"]
          period_value: number | null
          personal_budget_amount: number
          transfers_sorting: string[]
        }
        ComputedFields: never
        Insert: {
          accounts_sorting?: string[]
          budget_mode?: string
          carryover_strategy?: string
          family_variable_budget?: number
          id: string
          monthly_envelope?: number | null
          operations_sorting?: string[]
          period_type: Database["public"]["Enums"]["period_type"]
          period_value?: number | null
          personal_budget_amount?: number
          transfers_sorting?: string[]
        }
        Update: {
          accounts_sorting?: string[]
          budget_mode?: string
          carryover_strategy?: string
          family_variable_budget?: number
          id?: string
          monthly_envelope?: number | null
          operations_sorting?: string[]
          period_type?: Database["public"]["Enums"]["period_type"]
          period_value?: number | null
          personal_budget_amount?: number
          transfers_sorting?: string[]
        }
        Relationships: []
      }
      authorized_users: {
        Row: {
          added_at: string | null
          added_by: string | null
          avatar_url: string | null
          email: string
          is_admin: boolean
          is_allowed: boolean
          last_login_at: string | null
          name: string | null
          notes: string | null
          person_id: string | null
          review_since: string | null
        }
        ComputedFields: never
        Insert: {
          added_at?: string | null
          added_by?: string | null
          avatar_url?: string | null
          email: string
          is_admin?: boolean
          is_allowed?: boolean
          last_login_at?: string | null
          name?: string | null
          notes?: string | null
          person_id?: string | null
          review_since?: string | null
        }
        Update: {
          added_at?: string | null
          added_by?: string | null
          avatar_url?: string | null
          email?: string
          is_admin?: boolean
          is_allowed?: boolean
          last_login_at?: string | null
          name?: string | null
          notes?: string | null
          person_id?: string | null
          review_since?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "authorized_users_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          id: string
          name: string
          type: Database["public"]["Enums"]["transaction_type"] | null
        }
        ComputedFields: never
        Insert: {
          id: string
          name: string
          type?: Database["public"]["Enums"]["transaction_type"] | null
        }
        Update: {
          id?: string
          name?: string
          type?: Database["public"]["Enums"]["transaction_type"] | null
        }
        Relationships: []
      }
      expense_configs: {
        Row: {
          account_id: string
          amount: number
          beneficiary_id: string
          category: string
          day_of_month: number
          end_month: string | null
          id: string
          is_extra: boolean | null
          label: string
          start_month: string | null
          sub_category: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          beneficiary_id: string
          category: string
          day_of_month: number
          end_month?: string | null
          id: string
          is_extra?: boolean | null
          label: string
          start_month?: string | null
          sub_category?: string | null
        }
        Update: {
          account_id?: string
          amount?: number
          beneficiary_id?: string
          category?: string
          day_of_month?: number
          end_month?: string | null
          id?: string
          is_extra?: boolean | null
          label?: string
          start_month?: string | null
          sub_category?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_configs_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_configs_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      income_configs: {
        Row: {
          account_id: string
          amount: number
          beneficiary_id: string
          category: string
          day_of_month: number
          end_month: string | null
          id: string
          is_extra: boolean | null
          is_salary: boolean | null
          label: string
          start_month: string | null
          sub_category: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          beneficiary_id: string
          category: string
          day_of_month: number
          end_month?: string | null
          id: string
          is_extra?: boolean | null
          is_salary?: boolean | null
          label: string
          start_month?: string | null
          sub_category?: string | null
        }
        Update: {
          account_id?: string
          amount?: number
          beneficiary_id?: string
          category?: string
          day_of_month?: number
          end_month?: string | null
          id?: string
          is_extra?: boolean | null
          is_salary?: boolean | null
          label?: string
          start_month?: string | null
          sub_category?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "income_configs_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "income_configs_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      operation_reviews: {
        Row: {
          answered_at: string | null
          answered_by: string | null
          comment: string | null
          paid_item_instance_id: string
          person_id: string
          reassigned: boolean
          requested_at: string
          requested_by: string | null
          resolved_at: string | null
          status: string
          suggested_person_id: string | null
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          answered_by?: string | null
          comment?: string | null
          paid_item_instance_id: string
          person_id: string
          reassigned?: boolean
          requested_at?: string
          requested_by?: string | null
          resolved_at?: string | null
          status?: string
          suggested_person_id?: string | null
        }
        Update: {
          answered_at?: string | null
          answered_by?: string | null
          comment?: string | null
          paid_item_instance_id?: string
          person_id?: string
          reassigned?: boolean
          requested_at?: string
          requested_by?: string | null
          resolved_at?: string | null
          status?: string
          suggested_person_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "operation_reviews_paid_item_instance_id_fkey"
            columns: ["paid_item_instance_id"]
            isOneToOne: true
            referencedRelation: "paid_items"
            referencedColumns: ["instance_id"]
          },
          {
            foreignKeyName: "operation_reviews_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operation_reviews_suggested_person_id_fkey"
            columns: ["suggested_person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      paid_item_beneficiaries: {
        Row: {
          amount: number
          beneficiary_id: string
          created_at: string | null
          id: string
          paid_item_instance_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          beneficiary_id: string
          created_at?: string | null
          id?: string
          paid_item_instance_id: string
        }
        Update: {
          amount?: number
          beneficiary_id?: string
          created_at?: string | null
          id?: string
          paid_item_instance_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_item_beneficiaries_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paid_item_beneficiaries_paid_item_instance_id_fkey"
            columns: ["paid_item_instance_id"]
            isOneToOne: false
            referencedRelation: "paid_items"
            referencedColumns: ["instance_id"]
          },
        ]
      }
      paid_items: {
        Row: {
          account_id: string
          amount: number
          category: string
          comments: string | null
          instance_id: string
          is_extra: boolean | null
          is_refund: boolean
          is_salary: boolean | null
          is_variable: boolean | null
          is_waiting: boolean | null
          label: string
          payment_date: string
          position: number | null
          project_id: string | null
          sub_category: string | null
          type: Database["public"]["Enums"]["transaction_type"] | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          category: string
          comments?: string | null
          instance_id: string
          is_extra?: boolean | null
          is_refund?: boolean
          is_salary?: boolean | null
          is_variable?: boolean | null
          is_waiting?: boolean | null
          label: string
          payment_date: string
          position?: number | null
          project_id?: string | null
          sub_category?: string | null
          type?: Database["public"]["Enums"]["transaction_type"] | null
        }
        Update: {
          account_id?: string
          amount?: number
          category?: string
          comments?: string | null
          instance_id?: string
          is_extra?: boolean | null
          is_refund?: boolean
          is_salary?: boolean | null
          is_variable?: boolean | null
          is_waiting?: boolean | null
          label?: string
          payment_date?: string
          position?: number | null
          project_id?: string | null
          sub_category?: string | null
          type?: Database["public"]["Enums"]["transaction_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "paid_items_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paid_items_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          display_order: number | null
          id: string
          is_child: boolean | null
          name: string
        }
        ComputedFields: never
        Insert: {
          display_order?: number | null
          id: string
          is_child?: boolean | null
          name: string
        }
        Update: {
          display_order?: number | null
          id?: string
          is_child?: boolean | null
          name?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          created_at: string | null
          id: string
          is_archived: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_archived?: boolean
          name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_archived?: boolean
          name?: string
        }
        Relationships: []
      }
      saved_labels: {
        Row: {
          account_id: string | null
          beneficiary_id: string | null
          category_id: string | null
          id: string
          is_expense: boolean | null
          is_extra: boolean
          is_refund: boolean
          name: string
          sub_category_id: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          beneficiary_id?: string | null
          category_id?: string | null
          id?: string
          is_expense?: boolean | null
          is_extra?: boolean
          is_refund?: boolean
          name: string
          sub_category_id?: string | null
          type: string
        }
        Update: {
          account_id?: string | null
          beneficiary_id?: string | null
          category_id?: string | null
          id?: string
          is_expense?: boolean | null
          is_extra?: boolean
          is_refund?: boolean
          name?: string
          sub_category_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_labels_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_labels_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_labels_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_labels_sub_category_id_fkey"
            columns: ["sub_category_id"]
            isOneToOne: false
            referencedRelation: "sub_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      sub_categories: {
        Row: {
          category_id: string
          created_at: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string | null
          id?: string
          name: string
        }
        Update: {
          category_id?: string
          created_at?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "sub_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      transfers: {
        Row: {
          amount: number
          created_at: string | null
          date: string
          destination_account_id: string
          id: string
          is_interest: boolean | null
          label: string
          source_account_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string | null
          date: string
          destination_account_id: string
          id: string
          is_interest?: boolean | null
          label: string
          source_account_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          date?: string
          destination_account_id?: string
          id?: string
          is_interest?: boolean | null
          label?: string
          source_account_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfers_destination_account_id_fkey"
            columns: ["destination_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_source_account_id_fkey"
            columns: ["source_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      answer_operation_review: {
        Args: {
          p_answer: string
          p_comment?: string
          p_instance_id: string
          p_suggested_person_id?: string
        }
        Returns: boolean
      }
      apply_account_balance_delta: {
        Args: { p_account_id: string; p_delta: number }
        Returns: undefined
      }
      is_admin_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_allowed_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      paid_item_balance_impact: {
        Args: { p_amount: number; p_type: string }
        Returns: number
      }
      reassign_paid_item: {
        Args: { p_instance_id: string; p_person_id: string }
        Returns: undefined
      }
      set_account_balance: {
        Args: { p_account_id: string; p_balance: number }
        Returns: number
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      suggest_category_from_label: {
        Args: { p_label_name: string }
        Returns: {
          category_id: string
          category_name: string
          sub_category_id: string
          sub_category_name: string
        }[]
      }
      touch_authorized_user_login: {
        Args: { p_avatar_url: string; p_name: string }
        Returns: undefined
      }
      upsert_category_with_sub_categories: {
        Args: {
          p_id: string
          p_name: string
          p_sub_categories: Json
          p_type: string
        }
        Returns: undefined
      }
      upsert_paid_item_atomic: {
        Args: {
          p_account_id: string
          p_amount: number
          p_beneficiary_amounts?: Json
          p_category: string
          p_comments: string
          p_instance_id: string
          p_is_extra: boolean
          p_is_refund: boolean
          p_is_salary: boolean
          p_is_variable: boolean
          p_is_waiting: boolean
          p_label: string
          p_payment_date: string
          p_project_id?: string
          p_sub_category: string
          p_type: Database["public"]["Enums"]["transaction_type"]
        }
        Returns: undefined
      }
    }
    Enums: {
      account_type: "COURANT" | "EPARGNE" | "VIREMENT"
      period_type: "FIXED_DAYS" | "CALENDAR_WEEKS" | "CUSTOM_SPLIT"
      transaction_type: "EXPENSE" | "INCOME"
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
  public: {
    Enums: {
      account_type: ["COURANT", "EPARGNE", "VIREMENT"],
      period_type: ["FIXED_DAYS", "CALENDAR_WEEKS", "CUSTOM_SPLIT"],
      transaction_type: ["EXPENSE", "INCOME"],
    },
  },
} as const
