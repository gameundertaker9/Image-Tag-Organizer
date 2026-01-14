export interface ImageItem {
  id: string;
  filePath: string;
  displayName: string;
  tags: string[];
  groupId?: string;
  createdAt: number;
}

export interface ImageGroup {
  id: string;
  name: string;
  itemIds: string[];
  representativeImageId?: string;
  collapsed: boolean;
}

export interface TagCategory {
  id: string;
  name: string;
  color: string;
  tags: string[];
}
