export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      attendance: {
        Row: {
          id: string;
          meeting_id: string;
          note: string | null;
          profile_id: string;
          status: Database["public"]["Enums"]["attendance_status"];
          tap_time: string;
        };
        Insert: {
          id?: string;
          meeting_id: string;
          note?: string | null;
          profile_id: string;
          status?: Database["public"]["Enums"]["attendance_status"];
          tap_time?: string;
        };
        Update: {
          id?: string;
          meeting_id?: string;
          note?: string | null;
          profile_id?: string;
          status?: Database["public"]["Enums"]["attendance_status"];
          tap_time?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      divisions: {
        Row: {
          code: string;
          created_at: string;
          id: string;
          name: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      jobdesks: {
        Row: {
          created_at: string;
          deadline: string | null;
          description: string | null;
          division_id: string | null;
          file_name: string | null;
          file_url: string | null;
          id: string;
          profile_id: string;
          proker_id: string | null;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          seksi_name: string | null;
          status: Database["public"]["Enums"]["jobdesk_status"];
          timing: string | null;
          title: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          deadline?: string | null;
          description?: string | null;
          division_id?: string | null;
          file_name?: string | null;
          file_url?: string | null;
          id?: string;
          profile_id: string;
          proker_id?: string | null;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          seksi_name?: string | null;
          status?: Database["public"]["Enums"]["jobdesk_status"];
          timing?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          deadline?: string | null;
          description?: string | null;
          division_id?: string | null;
          file_name?: string | null;
          file_url?: string | null;
          id?: string;
          profile_id?: string;
          proker_id?: string | null;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          seksi_name?: string | null;
          status?: Database["public"]["Enums"]["jobdesk_status"];
          timing?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobdesks_division_id_fkey";
            columns: ["division_id"];
            isOneToOne: false;
            referencedRelation: "divisions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobdesks_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobdesks_proker_id_fkey";
            columns: ["proker_id"];
            isOneToOne: false;
            referencedRelation: "prokers";
            referencedColumns: ["id"];
          },
        ];
      };
      kpi_settings: {
        Row: {
          attendance_weight: number;
          cabinet_name: string;
          hero_image_url: string | null;
          id: number;
          jobdesk_weight: number;
          period_name: string;
          require_registration_code: boolean;
          signatory_label: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          attendance_weight?: number;
          cabinet_name?: string;
          hero_image_url?: string | null;
          id?: number;
          jobdesk_weight?: number;
          period_name?: string;
          require_registration_code?: boolean;
          signatory_label?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          attendance_weight?: number;
          cabinet_name?: string;
          hero_image_url?: string | null;
          id?: number;
          jobdesk_weight?: number;
          period_name?: string;
          require_registration_code?: boolean;
          signatory_label?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      meetings: {
        Row: {
          created_at: string;
          created_by: string | null;
          division_id: string | null;
          grace_minutes: number;
          id: string;
          meeting_date: string;
          meeting_type: string;
          proker_id: string | null;
          start_time: string;
          title: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          division_id?: string | null;
          grace_minutes?: number;
          id?: string;
          meeting_date: string;
          meeting_type?: string;
          proker_id?: string | null;
          start_time?: string;
          title: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          division_id?: string | null;
          grace_minutes?: number;
          id?: string;
          meeting_date?: string;
          meeting_type?: string;
          proker_id?: string | null;
          start_time?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meetings_division_id_fkey";
            columns: ["division_id"];
            isOneToOne: false;
            referencedRelation: "divisions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_proker_id_fkey";
            columns: ["proker_id"];
            isOneToOne: false;
            referencedRelation: "prokers";
            referencedColumns: ["id"];
          },
        ];
      };
      proker_assignments: {
        Row: {
          created_at: string;
          id: string;
          profile_id: string;
          proker_id: string;
          role_type: Database["public"]["Enums"]["proker_role_type"];
          seksi_name: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          profile_id: string;
          proker_id: string;
          role_type: Database["public"]["Enums"]["proker_role_type"];
          seksi_name?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          profile_id?: string;
          proker_id?: string;
          role_type?: Database["public"]["Enums"]["proker_role_type"];
          seksi_name?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "proker_assignments_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "proker_assignments_proker_id_fkey";
            columns: ["proker_id"];
            isOneToOne: false;
            referencedRelation: "prokers";
            referencedColumns: ["id"];
          },
        ];
      };
      prokers: {
        Row: {
          created_at: string;
          created_by: string | null;
          description: string | null;
          division_id: string | null;
          id: string;
          name: string;
          status: Database["public"]["Enums"]["proker_status"];
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          division_id?: string | null;
          id?: string;
          name: string;
          status?: Database["public"]["Enums"]["proker_status"];
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          division_id?: string | null;
          id?: string;
          name?: string;
          status?: Database["public"]["Enums"]["proker_status"];
        };
        Relationships: [
          {
            foreignKeyName: "prokers_division_id_fkey";
            columns: ["division_id"];
            isOneToOne: false;
            referencedRelation: "divisions";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          division_id: string | null;
          email: string | null;
          full_name: string;
          id: string;
          id_kartu: string | null;
          jabatan: string | null;
          nim: string | null;
          phone_number: string | null;
          status: Database["public"]["Enums"]["profile_status"];
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          division_id?: string | null;
          email?: string | null;
          full_name?: string;
          id: string;
          id_kartu?: string | null;
          jabatan?: string | null;
          nim?: string | null;
          phone_number?: string | null;
          status?: Database["public"]["Enums"]["profile_status"];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          division_id?: string | null;
          email?: string | null;
          full_name?: string;
          id?: string;
          id_kartu?: string | null;
          jabatan?: string | null;
          nim?: string | null;
          phone_number?: string | null;
          status?: Database["public"]["Enums"]["profile_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_division_id_fkey";
            columns: ["division_id"];
            isOneToOne: false;
            referencedRelation: "divisions";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          division_id: string | null;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          division_id?: string | null;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          division_id?: string | null;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_division_id_fkey";
            columns: ["division_id"];
            isOneToOne: false;
            referencedRelation: "divisions";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_update_member_role: {
        Args: { _new_role: Database["public"]["Enums"]["app_role"]; _target_user_id: string };
        Returns: Json;
      };
      calculate_all_kpi: {
        Args: { _from_date?: string | null; _to_date?: string | null };
        Returns: {
          approved_jobs: number;
          attendance_pct: number;
          attended: number;
          jobdesk_pct: number;
          kpi_score: number;
          profile_id: string;
          total_jobs: number;
          total_meetings: number;
        }[];
      };
      calculate_kpi: { Args: { _profile_id: string }; Returns: Json };
      delete_attendance: { Args: { _attendance_id: string }; Returns: Json };
      delete_division_safe: { Args: { _division_id: string }; Returns: Json };
      delete_member_account: { Args: { _target_user_id: string }; Returns: Json };
      get_admin_org_settings: { Args: Record<PropertyKey, never>; Returns: Json };
      get_kadiv_division: { Args: { _user_id: string }; Returns: string };
      get_user_division: { Args: { _user_id: string }; Returns: string };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_ketuplak: {
        Args: { _proker_id: string; _user_id: string };
        Returns: boolean;
      };
      is_koordinator: {
        Args: { _proker_id: string; _seksi_name: string; _user_id: string };
        Returns: boolean;
      };
      record_attendance: {
        Args: { _id_kartu: string; _meeting_id: string };
        Returns: Json;
      };
      record_manual_attendance: {
        Args: { _meeting_id: string; _note?: string | null; _profile_id: string; _status: string };
        Returns: Json;
      };
      register_card: {
        Args: { _id_kartu: string; _profile_id: string };
        Returns: Json;
      };
      reset_period_data: {
        Args: { _keep_current_admin?: boolean; _mode: string; _new_period_name?: string | null };
        Returns: Json;
      };
      update_org_settings: {
        Args: {
          _attendance_weight?: number | null;
          _cabinet_name: string;
          _period_name: string;
          _registration_code?: string | null;
          _require_registration_code: boolean;
          _signatory_label: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      app_role: "bph" | "hr_admin" | "kadiv" | "anggota";
      attendance_status: "hadir" | "telat" | "izin" | "sakit";
      jobdesk_status: "ditugaskan" | "diajukan" | "disetujui" | "ditolak";
      profile_status: "pending" | "aktif";
      proker_status: "perencanaan" | "rapat_1" | "rapat_2" | "rapat_3" | "pelaksanaan" | "selesai";
      proker_role_type: "ketua_pelaksana" | "sekretaris" | "bendahara" | "koordinator" | "anggota";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["bph", "hr_admin", "kadiv", "anggota"],
      attendance_status: ["hadir", "telat", "izin", "sakit"],
      jobdesk_status: ["ditugaskan", "diajukan", "disetujui", "ditolak"],
      profile_status: ["pending", "aktif"],
      proker_status: ["perencanaan", "rapat_1", "rapat_2", "rapat_3", "pelaksanaan", "selesai"],
      proker_role_type: ["ketua_pelaksana", "sekretaris", "bendahara", "koordinator", "anggota"],
    },
  },
} as const;
