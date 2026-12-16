
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "api_usage": {
                  Row: {
                    "bucket": string,"count": number,"user_id": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"count"?: number,"user_id": string,"window_start": string
                  }
                  Update: {
                    "bucket"?: string,"count"?: number,"user_id"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"companies": {
                  Row: {
                    "accounting_standard": string,"accounting_standard_source": string,"ceo": string | null,"country": string | null,"created_at": string,"description": string | null,"employees": number | null,"exchange_code": string,"fiscal_year_end_month": number | null,"fundamentals_updated_at": string | null,"id": number,"industry": string | null,"ir_url": string | null,"is_active": boolean,"isin": string | null,"name": string,"prices_updated_at": string | null,"profile_updated_at": string | null,"provider": string,"provider_symbol": string,"reporting_currency": string | null,"sector": string | null,"ticker": string,"trading_currency": string,"updated_at": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accounting_standard"?: string,"accounting_standard_source"?: string,"ceo"?: string | null,"country"?: string | null,"created_at"?: string,"description"?: string | null,"employees"?: number | null,"exchange_code": string,"fiscal_year_end_month"?: number | null,"fundamentals_updated_at"?: string | null,"id"?: never,"industry"?: string | null,"ir_url"?: string | null,"is_active"?: boolean,"isin"?: string | null,"name": string,"prices_updated_at"?: string | null,"profile_updated_at"?: string | null,"provider": string,"provider_symbol": string,"reporting_currency"?: string | null,"sector"?: string | null,"ticker": string,"trading_currency": string,"updated_at"?: string,"website"?: string | null
                  }
                  Update: {
                    "accounting_standard"?: string,"accounting_standard_source"?: string,"ceo"?: string | null,"country"?: string | null,"created_at"?: string,"description"?: string | null,"employees"?: number | null,"exchange_code"?: string,"fiscal_year_end_month"?: number | null,"fundamentals_updated_at"?: string | null,"id"?: never,"industry"?: string | null,"ir_url"?: string | null,"is_active"?: boolean,"isin"?: string | null,"name"?: string,"prices_updated_at"?: string | null,"profile_updated_at"?: string | null,"provider"?: string,"provider_symbol"?: string,"reporting_currency"?: string | null,"sector"?: string | null,"ticker"?: string,"trading_currency"?: string,"updated_at"?: string,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "companies_exchange_code_fkey"
      columns: ["exchange_code"]
isOneToOne: false
      referencedRelation: "exchanges"
      referencedColumns: ["code"]
    }
                  ]
                },"estimates": {
                  Row: {
                    "as_of": string,"company_id": number,"currency": string | null,"ebit_avg": number | null,"ebitda_avg": number | null,"eps_analysts": number | null,"eps_avg": number | null,"eps_high": number | null,"eps_low": number | null,"extra": NonNullable<Json>,"fetched_at": string,"fiscal_quarter": number | null,"fiscal_year": number,"net_income_avg": number | null,"period_end": string,"period_type": string,"revenue_analysts": number | null,"revenue_avg": number | null,"revenue_high": number | null,"revenue_low": number | null,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "as_of": string,"company_id": number,"currency"?: string | null,"ebit_avg"?: number | null,"ebitda_avg"?: number | null,"eps_analysts"?: number | null,"eps_avg"?: number | null,"eps_high"?: number | null,"eps_low"?: number | null,"extra"?: NonNullable<Json>,"fetched_at"?: string,"fiscal_quarter"?: number | null,"fiscal_year": number,"net_income_avg"?: number | null,"period_end": string,"period_type": string,"revenue_analysts"?: number | null,"revenue_avg"?: number | null,"revenue_high"?: number | null,"revenue_low"?: number | null,"source": string
                  }
                  Update: {
                    "as_of"?: string,"company_id"?: number,"currency"?: string | null,"ebit_avg"?: number | null,"ebitda_avg"?: number | null,"eps_analysts"?: number | null,"eps_avg"?: number | null,"eps_high"?: number | null,"eps_low"?: number | null,"extra"?: NonNullable<Json>,"fetched_at"?: string,"fiscal_quarter"?: number | null,"fiscal_year"?: number,"net_income_avg"?: number | null,"period_end"?: string,"period_type"?: string,"revenue_analysts"?: number | null,"revenue_avg"?: number | null,"revenue_high"?: number | null,"revenue_low"?: number | null,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "estimates_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"exchanges": {
                  Row: {
                    "code": string,"country": string,"currency": string,"name": string,"provider_codes": NonNullable<Json>,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"country": string,"currency": string,"name": string,"provider_codes"?: NonNullable<Json>,"timezone": string
                  }
                  Update: {
                    "code"?: string,"country"?: string,"currency"?: string,"name"?: string,"provider_codes"?: NonNullable<Json>,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"financial_statements": {
                  Row: {
                    "company_id": number,"currency": string,"data": NonNullable<Json>,"fetched_at": string,"filing_date": string | null,"fiscal_quarter": number | null,"fiscal_year": number,"period_end": string,"period_type": string,"source": string,"statement": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": number,"currency": string,"data": NonNullable<Json>,"fetched_at"?: string,"filing_date"?: string | null,"fiscal_quarter"?: number | null,"fiscal_year": number,"period_end": string,"period_type": string,"source": string,"statement": string
                  }
                  Update: {
                    "company_id"?: number,"currency"?: string,"data"?: NonNullable<Json>,"fetched_at"?: string,"filing_date"?: string | null,"fiscal_quarter"?: number | null,"fiscal_year"?: number,"period_end"?: string,"period_type"?: string,"source"?: string,"statement"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_statements_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"fx_rates": {
                  Row: {
                    "base": string,"date": string,"quote": string,"rate": number,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base": string,"date": string,"quote": string,"rate": number,"source": string
                  }
                  Update: {
                    "base"?: string,"date"?: string,"quote"?: string,"rate"?: number,"source"?: string
                  }
                  Relationships: [
                    
                  ]
                },"prices_daily": {
                  Row: {
                    "adj_close": number | null,"close": number,"company_id": number,"date": string,"high": number | null,"low": number | null,"open": number | null,"volume": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adj_close"?: number | null,"close": number,"company_id": number,"date": string,"high"?: number | null,"low"?: number | null,"open"?: number | null,"volume"?: number | null
                  }
                  Update: {
                    "adj_close"?: number | null,"close"?: number,"company_id"?: number,"date"?: string,"high"?: number | null,"low"?: number | null,"open"?: number | null,"volume"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "prices_daily_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_currency": string | null,"display_name": string | null,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_currency"?: string | null,"display_name"?: string | null,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_currency"?: string | null,"display_name"?: string | null,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"provider_usage_daily": {
                  Row: {
                    "calls": number,"day": string,"provider": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calls"?: number,"day"?: string,"provider": string
                  }
                  Update: {
                    "calls"?: number,"day"?: string,"provider"?: string
                  }
                  Relationships: [
                    
                  ]
                },"saved_screens": {
                  Row: {
                    "created_at": string,"filters": NonNullable<Json>,"id": string,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"filters"?: NonNullable<Json>,"id"?: string,"name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"filters"?: NonNullable<Json>,"id"?: string,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sync_log": {
                  Row: {
                    "details": NonNullable<Json>,"finished_at": string | null,"id": number,"job": string,"started_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "details"?: NonNullable<Json>,"finished_at"?: string | null,"id"?: never,"job": string,"started_at"?: string,"status": string
                  }
                  Update: {
                    "details"?: NonNullable<Json>,"finished_at"?: string | null,"id"?: never,"job"?: string,"started_at"?: string,"status"?: string
                  }
                  Relationships: [
                    
                  ]
                },"watchlist_items": {
                  Row: {
                    "added_at": string,"company_id": number,"watchlist_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"company_id": number,"watchlist_id": string
                  }
                  Update: {
                    "added_at"?: string,"company_id"?: number,"watchlist_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "watchlist_items_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "watchlist_items_watchlist_id_fkey"
      columns: ["watchlist_id"]
isOneToOne: false
      referencedRelation: "watchlists"
      referencedColumns: ["id"]
    }
                  ]
                },"watchlists": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "consume_api_quota":
{ Args: { "p_bucket": string,"p_limit": number,"p_window_seconds": number }; Returns: {
              "allowed": boolean,"reset_at": string,"used": number
            }[]
                           },
"increment_provider_usage":
{ Args: { "p_calls"?: number,"p_provider": string }; Returns: number
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
