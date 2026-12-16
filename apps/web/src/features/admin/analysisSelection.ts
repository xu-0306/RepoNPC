export type AnalysisSelectionRoleView = {
  profile_id: string | null;
  model_id: string | null;
  status: string;
  connection_revision?: number;
  tested?: boolean;
};

export type AnalysisSelectionView = {
  selection: {
    chat_profile_id: string | null;
    embedding_profile_id: string | null;
    generation: number;
    updated_at: string;
  };
  eligible: boolean;
  reason: string;
  chat: AnalysisSelectionRoleView;
  embedding: AnalysisSelectionRoleView;
};
