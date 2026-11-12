export interface Category {
    _id: string;
    name: string;
    slug: string;
    description?: string;
    isActive: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export interface CategoryWriteRequest {
    name: string;
    description?: string;
    isActive?: boolean;
}
