import { getStudyMaterials } from "@/lib/content/site";

/** Study material published from the admin panel, grouped by category. */
export default async function StudyMaterialList() {
  const groups = await getStudyMaterials();
  if (groups.length === 0) return null;

  return (
    <div className="button-container">
      <h2 className="container-title">📚 Latest Study Material</h2>
      {groups.map((group) => (
        <div key={group.category} style={{ marginTop: 16 }}>
          <h3 style={{ margin: "0 0 10px", fontSize: "1.05rem" }}>{group.category}</h3>
          <div className="btn-row">
            {group.items.map((item) => (
              <a
                key={item.id}
                className="btn btn-ghost"
                href={item.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.title}
                {item.language === "hi" ? " (हिंदी)" : ""} ↓
              </a>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
