import { apiFetch, apiUpload } from "./client";
import type {
  Ontology,
  Relationship,
  RelationshipArtifact,
  RelationshipProperty,
  Vertex,
  VertexArtifact,
  VertexProperty,
} from "../types/api";

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) search.set(key, value);
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function listOntologies(params: {
  scope?: "public" | "personal";
  search?: string;
} = {}): Promise<Ontology[]> {
  return apiFetch<Ontology[]>(`/api/ontologies/${query(params)}`);
}

export function getOntology(id: string): Promise<Ontology> {
  return apiFetch<Ontology>(`/api/ontologies/${id}/`);
}

export function createOntology(data: Record<string, unknown>): Promise<Ontology> {
  return apiFetch<Ontology>("/api/ontologies/", { method: "POST", body: JSON.stringify(data) });
}

export function updateOntology(id: string, data: Record<string, unknown>): Promise<Ontology> {
  return apiFetch<Ontology>(`/api/ontologies/${id}/`, { method: "PATCH", body: JSON.stringify(data) });
}

export function deleteOntology(id: string): Promise<void> {
  return apiFetch<void>(`/api/ontologies/${id}/`, { method: "DELETE" });
}

export function importOntology(file: File, isPublic?: boolean): Promise<Ontology> {
  const data = new FormData();
  data.append("file", file);
  if (isPublic !== undefined) {
    data.append("is_public", String(isPublic));
  }
  return apiUpload<Ontology>("/api/ontologies/import/", data);
}

export function listVertices(params: { ontology?: string; type?: string; search?: string }): Promise<Vertex[]> {
  return apiFetch<Vertex[]>(`/api/vertices/${query(params)}`);
}

export function createVertex(data: Record<string, unknown>): Promise<Vertex> {
  return apiFetch<Vertex>("/api/vertices/", { method: "POST", body: JSON.stringify(data) });
}

export function updateVertex(id: string, data: Record<string, unknown>): Promise<Vertex> {
  return apiFetch<Vertex>(`/api/vertices/${id}/`, { method: "PATCH", body: JSON.stringify(data) });
}

export function deleteVertex(id: string): Promise<void> {
  return apiFetch<void>(`/api/vertices/${id}/`, { method: "DELETE" });
}

export function listRelationships(params: {
  ontology?: string;
  type?: string;
  source?: string;
  target?: string;
}): Promise<Relationship[]> {
  return apiFetch<Relationship[]>(`/api/relationships/${query(params)}`);
}

export function createRelationship(data: Record<string, unknown>): Promise<Relationship> {
  return apiFetch<Relationship>("/api/relationships/", { method: "POST", body: JSON.stringify(data) });
}

export function updateRelationship(id: string, data: Record<string, unknown>): Promise<Relationship> {
  return apiFetch<Relationship>(`/api/relationships/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteRelationship(id: string): Promise<void> {
  return apiFetch<void>(`/api/relationships/${id}/`, { method: "DELETE" });
}

export function deleteRelationshipsByType(
  ontologyId: string,
  typeId: string,
): Promise<{ ontology: string; type: string; deleted: number }> {
  return apiFetch<{ ontology: string; type: string; deleted: number }>(
    `/api/relationships/delete-by-type/${query({ ontology: ontologyId, type: typeId })}`,
    { method: "DELETE" },
  );
}

export function listVertexProperties(vertexId: string): Promise<VertexProperty[]> {
  return apiFetch<VertexProperty[]>(`/api/vertex-properties/${query({ vertex: vertexId })}`);
}

export function createVertexProperty(data: Record<string, unknown>): Promise<VertexProperty> {
  return apiFetch<VertexProperty>("/api/vertex-properties/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateVertexProperty(id: string, data: Record<string, unknown>): Promise<VertexProperty> {
  return apiFetch<VertexProperty>(`/api/vertex-properties/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteVertexProperty(id: string): Promise<void> {
  return apiFetch<void>(`/api/vertex-properties/${id}/`, { method: "DELETE" });
}

export function listVertexArtifacts(vertexId: string): Promise<VertexArtifact[]> {
  return apiFetch<VertexArtifact[]>(`/api/vertex-artifacts/${query({ vertex: vertexId })}`);
}

export function createVertexArtifact(data: Record<string, unknown>): Promise<VertexArtifact> {
  return apiFetch<VertexArtifact>("/api/vertex-artifacts/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateVertexArtifact(id: string, data: Record<string, unknown>): Promise<VertexArtifact> {
  return apiFetch<VertexArtifact>(`/api/vertex-artifacts/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteVertexArtifact(id: string): Promise<void> {
  return apiFetch<void>(`/api/vertex-artifacts/${id}/`, { method: "DELETE" });
}

export function listRelationshipProperties(relationshipId: string): Promise<RelationshipProperty[]> {
  return apiFetch<RelationshipProperty[]>(
    `/api/relationship-properties/${query({ relationship: relationshipId })}`,
  );
}

export function createRelationshipProperty(data: Record<string, unknown>): Promise<RelationshipProperty> {
  return apiFetch<RelationshipProperty>("/api/relationship-properties/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateRelationshipProperty(
  id: string,
  data: Record<string, unknown>,
): Promise<RelationshipProperty> {
  return apiFetch<RelationshipProperty>(`/api/relationship-properties/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteRelationshipProperty(id: string): Promise<void> {
  return apiFetch<void>(`/api/relationship-properties/${id}/`, { method: "DELETE" });
}

export function listRelationshipArtifacts(relationshipId: string): Promise<RelationshipArtifact[]> {
  return apiFetch<RelationshipArtifact[]>(
    `/api/relationship-artifacts/${query({ relationship: relationshipId })}`,
  );
}

export function createRelationshipArtifact(data: Record<string, unknown>): Promise<RelationshipArtifact> {
  return apiFetch<RelationshipArtifact>("/api/relationship-artifacts/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateRelationshipArtifact(
  id: string,
  data: Record<string, unknown>,
): Promise<RelationshipArtifact> {
  return apiFetch<RelationshipArtifact>(`/api/relationship-artifacts/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteRelationshipArtifact(id: string): Promise<void> {
  return apiFetch<void>(`/api/relationship-artifacts/${id}/`, { method: "DELETE" });
}
