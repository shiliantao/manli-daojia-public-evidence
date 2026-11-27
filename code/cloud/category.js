const { db, _, requireAdmin, error } = require('manli-common')
const admin = require('./admin')

function categoryPath(category, map) {
  const parent = map[category.parent_id]
  return parent ? `${categoryPath(parent, map)}/${category._id}` : String(category._id)
}

function categoryView(category, map) {
  const path = categoryPath(category, map)
  return {
    typeId: category._id,
    parentPath: path.split('/').slice(0, -1).join('/'),
    path,
    name: category.name,
    icon: category.icon || '',
    background: category.background || '',
    sort: Number(category.sort) || 0,
    status: category.deleted_at || category.status === 'disabled' ? 0 : 1,
    children: [],
    parentId: category.parent_id || ''
  }
}

async function addType(params = {}) {
  const parentId = params.parentPath ? String(params.parentPath).split('/').pop() : ''
  return admin.createResource.call(this, { resource: 'categories', data: { name: params.name, parent_id: parentId, icon: params.icon || '', background: params.background || '#EAF3E5', status: 'enabled', sort: Number(params.sort) || 0 } })
}

async function getType(params = {}) {
  await requireAdmin(this, ['SUPER_ADMIN', 'SUB_ADMIN'])
  const result = await db.collection('goods_category').where({ deleted_at: _.exists(false) }).orderBy('sort', 'asc').limit(500).get()
  const map = Object.fromEntries(result.data.map(item => [item._id, item]))
  const nodes = Object.fromEntries(result.data.map(item => [item._id, categoryView(item, map)]))
  const roots = []
  Object.values(nodes).forEach(node => {
    const parent = nodes[node.parentId]
    if (parent) parent.children.push(node)
    else roots.push(node)
  })
  const typeId = params.typeId || params.id
  return typeId ? (nodes[typeId] ? nodes[typeId].children : []) : roots
}

async function updateType(params = {}) {
  const id = params.typeId || params.id
  if (!id) error(400, '缺少分类ID')
  const data = { name: params.name, icon: params.icon, background: params.background, status: 'enabled' }
  if (params.sort !== undefined) data.sort = Number(params.sort) || 0
  // 仅显式传入父级路径时才调整归属；空值不再清空 parent_id，防止修改子分类时误升为一级分类
  if (params.parentPath) data.parent_id = String(params.parentPath).split('/').pop()
  Object.keys(data).forEach(key => data[key] === undefined && delete data[key])
  return admin.updateResource.call(this, { resource: 'categories', id, data })
}

async function deleteType(params = {}) {
  return admin.removeResource.call(this, { resource: 'categories', id: params.typeId || params.id })
}

async function deleteBatchType(params = {}) {
  const ids = Array.isArray(params) ? params : params.typeIdList || params.ids
  return admin.batchRemoveResource.call(this, { resource: 'categories', ids: (ids || []).map(String) })
}

module.exports = { addType, getType, updateType, deleteType, deleteBatchType }
