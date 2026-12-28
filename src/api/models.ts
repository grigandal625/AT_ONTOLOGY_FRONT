import { apiFetch, apiUpload } from "./client";
import type {
  Constraint,
  DataType,
  MeInfo,
  OntologyModel,
  PageParams,
  Paginated,
  RelationshipType,
  RelationshipTypeArtifact,
  RelationshipTypeProperty,
  VertexType,
  VertexTypeArtifact,
  VertexTypeProperty,
} from "../types/api";

function query(params: object): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function getMe(): Promise<MeInfo> {
  return apiFetch<MeInfo>("/api/me/");
}

export function listModels(
  params: { search?: string } & PageParams = {},
): Promise<Paginated<OntologyModel>> {
  return apiFetch<Paginated<OntologyModel>>(`/api/ontology-models/${query(params)}`);
}

export function getModel(id: string): Promise<OntologyModel> {
  return apiFetch<OntologyModel>(`/api/ontology-models/${id}/`);
}

export function createModel(data: Record<string, unknown>): Promise<OntologyModel> {
  return apiFetch<OntologyModel>("/api/ontology-models/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateModel(id: string, data: Record<string, unknown>): Promise<OntologyModel> {
  return apiFetch<OntologyModel>(`/api/ontology-models/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteModel(id: string): Promise<void> {
  return apiFetch<void>(`/api/ontology-models/${id}/`, { method: "DELETE" });
}

export function importModel(file: File): Promise<OntologyModel> {
  const data = new FormData();
  data.append("file", file);
  return apiUpload<OntologyModel>("/api/ontology-models/import/", data);
}

export function listDataTypes(
  params: { ontology_model?: string; search?: string } & PageParams = {},
): Promise<Paginated<DataType>> {
  return apiFetch<Paginated<DataType>>(`/api/data-types/${query(params)}`);
}

export function createDataType(data: Record<string, unknown>): Promise<DataType> {
  return apiFetch<DataType>("/api/data-types/", { method: "POST", body: JSON.stringify(data) });
}

export function updateDataType(id: string, data: Record<string, unknown>): Promise<DataType> {
  return apiFetch<DataType>(`/api/data-types/${id}/`, { method: "PATCH", body: JSON.stringify(data) });
}

export function deleteDataType(id: string): Promise<void> {
  return apiFetch<void>(`/api/data-types/${id}/`, { method: "DELETE" });
}

export function listConstraints(
  params: { data_type?: string } & PageParams = {},
): Promise<Paginated<Constraint>> {
  return apiFetch<Paginated<Constraint>>(`/api/constraints/${query(params)}`);
}

export function createConstraint(data: Record<string, unknown>): Promise<Constraint> {
  return apiFetch<Constraint>("/api/constraints/", { method: "POST", body: JSON.stringify(data) });
}

export function updateConstraint(id: string, data: Record<string, unknown>): Promise<Constraint> {
  return apiFetch<Constraint>(`/api/constraints/${id}/`, { method: "PATCH", body: JSON.stringify(data) });
}

export function deleteConstraint(id: string): Promise<void> {
  return apiFetch<void>(`/api/constraints/${id}/`, { method: "DELETE" });
}

export function listVertexTypes(
  params: { ontology_model?: string; search?: string } & PageParams = {},
): Promise<Paginated<VertexType>> {
  return apiFetch<Paginated<VertexType>>(`/api/vertex-types/${query(params)}`);
}

export function createVertexType(data: Record<string, unknown>): Promise<VertexType> {
  return apiFetch<VertexType>("/api/vertex-types/", { method: "POST", body: JSON.stringify(data) });
}

export function updateVertexType(id: string, data: Record<string, unknown>): Promise<VertexType> {
  return apiFetch<VertexType>(`/api/vertex-types/${id}/`, { method: "PATCH", body: JSON.stringify(data) });
}

export function deleteVertexType(id: string): Promise<void> {
  return apiFetch<void>(`/api/vertex-types/${id}/`, { method: "DELETE" });
}

export function listRelationshipTypes(
  params: { ontology_model?: string } & PageParams = {},
): Promise<Paginated<RelationshipType>> {
  return apiFetch<Paginated<RelationshipType>>(`/api/relationship-types/${query(params)}`);
}

export function createRelationshipType(data: Record<string, unknown>): Promise<RelationshipType> {
  return apiFetch<RelationshipType>("/api/relationship-types/", { method: "POST", body: JSON.stringify(data) });
}

export function updateRelationshipType(
  id: string,
  data: Record<string, unknown>,
): Promise<RelationshipType> {
  return apiFetch<RelationshipType>(`/api/relationship-types/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteRelationshipType(id: string): Promise<void> {
  return apiFetch<void>(`/api/relationship-types/${id}/`, { method: "DELETE" });
}

export function listVertexTypeProperties(
  vertexTypeId: string,
  params: PageParams = {},
): Promise<Paginated<VertexTypeProperty>> {
  return apiFetch<Paginated<VertexTypeProperty>>(
    `/api/vertex-type-properties/${query({ vertex_type: vertexTypeId, ...params })}`,
  );
}

export function createVertexTypeProperty(data: Record<string, unknown>): Promise<VertexTypeProperty> {
  return apiFetch<VertexTypeProperty>("/api/vertex-type-properties/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateVertexTypeProperty(
  id: string,
  data: Record<string, unknown>,
): Promise<VertexTypeProperty> {
  return apiFetch<VertexTypeProperty>(`/api/vertex-type-properties/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteVertexTypeProperty(id: string): Promise<void> {
  return apiFetch<void>(`/api/vertex-type-properties/${id}/`, { method: "DELETE" });
}

export function listVertexTypeArtifacts(
  vertexTypeId: string,
  params: PageParams = {},
): Promise<Paginated<VertexTypeArtifact>> {
  return apiFetch<Paginated<VertexTypeArtifact>>(
    `/api/vertex-type-artifacts/${query({ vertex_type: vertexTypeId, ...params })}`,
  );
}

export function createVertexTypeArtifact(data: Record<string, unknown>): Promise<VertexTypeArtifact> {
  return apiFetch<VertexTypeArtifact>("/api/vertex-type-artifacts/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateVertexTypeArtifact(
  id: string,
  data: Record<string, unknown>,
): Promise<VertexTypeArtifact> {
  return apiFetch<VertexTypeArtifact>(`/api/vertex-type-artifacts/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteVertexTypeArtifact(id: string): Promise<void> {
  return apiFetch<void>(`/api/vertex-type-artifacts/${id}/`, { method: "DELETE" });
}

export function listRelationshipTypeProperties(
  relationshipTypeId: string,
  params: PageParams = {},
): Promise<Paginated<RelationshipTypeProperty>> {
  return apiFetch<Paginated<RelationshipTypeProperty>>(
    `/api/relationship-type-properties/${query({ relationship_type: relationshipTypeId, ...params })}`,
  );
}

export function createRelationshipTypeProperty(
  data: Record<string, unknown>,
): Promise<RelationshipTypeProperty> {
  return apiFetch<RelationshipTypeProperty>("/api/relationship-type-properties/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateRelationshipTypeProperty(
  id: string,
  data: Record<string, unknown>,
): Promise<RelationshipTypeProperty> {
  return apiFetch<RelationshipTypeProperty>(`/api/relationship-type-properties/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteRelationshipTypeProperty(id: string): Promise<void> {
  return apiFetch<void>(`/api/relationship-type-properties/${id}/`, { method: "DELETE" });
}

export function listRelationshipTypeArtifacts(
  relationshipTypeId: string,
  params: PageParams = {},
): Promise<Paginated<RelationshipTypeArtifact>> {
  return apiFetch<Paginated<RelationshipTypeArtifact>>(
    `/api/relationship-type-artifacts/${query({ relationship_type: relationshipTypeId, ...params })}`,
  );
}

export function createRelationshipTypeArtifact(
  data: Record<string, unknown>,
): Promise<RelationshipTypeArtifact> {
  return apiFetch<RelationshipTypeArtifact>("/api/relationship-type-artifacts/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateRelationshipTypeArtifact(
  id: string,
  data: Record<string, unknown>,
): Promise<RelationshipTypeArtifact> {
  return apiFetch<RelationshipTypeArtifact>(`/api/relationship-type-artifacts/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteRelationshipTypeArtifact(id: string): Promise<void> {
  return apiFetch<void>(`/api/relationship-type-artifacts/${id}/`, { method: "DELETE" });
}


export async function collectModelFamily(modelIds: string[]): Promise<string[]> {
  const visited = new Set<string>();
  const queue = modelIds.filter(Boolean);
  while (queue.length > 0) {
    const modelId = queue.shift() as string;
    if (visited.has(modelId)) continue;
    visited.add(modelId);
    try {
      const model = await getModel(modelId);
      model.imports.forEach((importId) => {
        if (!visited.has(importId)) queue.push(importId);
      });
    } catch {
      // ignore missing/inaccessible model reference; API validation will report it
    }
  }
  return Array.from(visited);
}
