export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface PageParams {
  page?: number;
  page_size?: number;
}

export interface MeInfo {
  id: number | null;
  username: string | null;
  is_superuser: boolean;
}

export interface OntologyModel {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  imports: string[];
}

export interface DataType {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  ontology_model: string;
  derived_from: string | null;
  object_schema: unknown;
}

export interface Constraint {
  id: string;
  data_type: string;
  name: string;
  data: Record<string, unknown>;
}

export interface VertexType {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  ontology_model: string;
  derived_from: string | null;
  metadata: unknown;
}

export interface RelationshipType {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  ontology_model: string;
  derived_from: string | null;
  metadata: unknown;
  valid_source_types: string[];
  valid_target_types: string[];
}

export interface VertexTypeProperty {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  vertex_type: string;
  type: string | null;
  required: boolean;
  default: unknown;
  initializable: boolean;
  allows_multiple: boolean;
  min_assignments: number | null;
  max_assignments: number | null;
}

export interface RelationshipTypeProperty {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  relationship_type: string;
  type: string | null;
  required: boolean;
  default: unknown;
  initializable: boolean;
  allows_multiple: boolean;
  min_assignments: number | null;
  max_assignments: number | null;
}

export interface VertexTypeArtifact {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  vertex_type: string;
  default_path: string | null;
  default_content: string | null;
  mime_type: string;
  required: boolean;
  allows_multiple: boolean;
  min_assignments: number | null;
  max_assignments: number | null;
}

export interface RelationshipTypeArtifact {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  relationship_type: string;
  default_path: string | null;
  default_content: string | null;
  mime_type: string;
  required: boolean;
  allows_multiple: boolean;
  min_assignments: number | null;
  max_assignments: number | null;
}

export interface Ontology {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  imports: string[];
  user_id: number | null;
  is_public: boolean;
}

export interface Vertex {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  ontology: string;
  type: string;
  metadata: unknown;
}

export interface Relationship {
  id: string;
  name: string;
  label: string | null;
  description: string | null;
  ontology: string;
  type: string;
  source: string;
  target: string;
  source_name?: string;
  source_label?: string | null;
  target_name?: string;
  target_label?: string | null;
  metadata: unknown;
}

export interface VertexProperty {
  id: string;
  vertex: string;
  definition: string;
  value: unknown;
}

export interface RelationshipProperty {
  id: string;
  relationship: string;
  definition: string;
  value: unknown;
}

export interface VertexArtifact {
  id: string;
  vertex: string;
  definition: string;
  path: string | null;
  content: string | null;
}

export interface RelationshipArtifact {
  id: string;
  relationship: string;
  definition: string;
  path: string | null;
  content: string | null;
}
